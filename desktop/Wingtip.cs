using System;
using System.Text;
using System.IO;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Windows.Forms;
using System.Threading;
using System.Runtime.InteropServices;

class Coach : Form {
 [DllImport("user32.dll")] static extern bool SetProcessDpiAwarenessContext(IntPtr mode);
 [DllImport("user32.dll")] static extern bool DestroyIcon(IntPtr h);
 [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
 static readonly Color mint=Color.FromArgb(132,235,208), ink=Color.FromArgb(247,248,250),
  grey=Color.FromArgb(173,185,197),body=Color.FromArgb(216,222,230),dark=Color.FromArgb(11,40,36);
 readonly NotifyIcon tray=new NotifyIcon();
 readonly System.Windows.Forms.Timer timeout=new System.Windows.Forms.Timer();
 readonly ToolStripMenuItem status=new ToolStripMenuItem("正在连接 Wingtip");
 readonly ToolStripMenuItem mute=new ToolStripMenuItem("静音所有提醒");
 readonly ToolStripMenuItem drafts=new ToolStripMenuItem("输入时提醒 · 仅当前授权项目");
 readonly ToolStripMenuItem recall=new ToolStripMenuItem("回看上一条提醒");
 readonly ToolStripMenuItem restore=new ToolStripMenuItem("恢复本次略过的主题");
 readonly ToolStripMenuItem smart=new ToolStripMenuItem("智能提醒 · 未开启");
 readonly ToolStripMenuItem inputState=new ToolStripMenuItem("草稿未开启");
 float scale;
 Anchor anchor;
 Point origin;
 readonly System.Windows.Forms.Timer follow=new System.Windows.Forms.Timer();
 int epoch;
 int pointer=-1;
 bool above=true;
 readonly bool capture;
 string[] card;
 bool preview;
 protected override bool ShowWithoutActivation {get{return true;}}
 protected override CreateParams CreateParams {get{CreateParams p=base.CreateParams;p.ExStyle|=0x08000000 | 0x80 | 0x80000;return p;}}
 int px(int n){return (int)Math.Round(n*scale);}
 void Emit(string text){Console.WriteLine(text);Console.Out.Flush();}
 void HideCard(){epoch++;follow.Stop();timeout.Stop();Hide();card=null;pressed=hover=0;}
 Icon MakeIcon(){
  using(var bmp=new Bitmap(64,64))using(var g=Graphics.FromImage(bmp)){
   g.SmoothingMode=SmoothingMode.AntiAlias;
   using(var b=new SolidBrush(Color.FromArgb(26,39,43)))g.FillEllipse(b,0,0,64,64);
   Wing(g,8,10,46);
   var h=bmp.GetHicon();var icon=(Icon)Icon.FromHandle(h).Clone();DestroyIcon(h);return icon;
  }
 }
 Coach(bool shot){
  capture=shot;
  using(Graphics g=CreateGraphics())scale=g.DpiX/96;
  AutoScaleMode=AutoScaleMode.None;
  Text="Wingtip · 桌面协作导师";FormBorderStyle=FormBorderStyle.None;
  ShowInTaskbar=false;TopMost=true;StartPosition=FormStartPosition.Manual;
  DoubleBuffered=true;
  tray.Icon=MakeIcon();tray.Text="Wingtip · 正在连接";
  var menu=new ContextMenuStrip();
  menu.Items.Add(status);status.Enabled=false;
  menu.Items.Add(recall);recall.Enabled=false;recall.Click+=(s,e)=>Emit("recall");
  menu.Items.Add(drafts);drafts.Click+=(s,e)=>Emit("drafts");
  menu.Items.Add(restore);restore.Enabled=false;restore.Click+=(s,e)=>Emit("restore-topics");
  menu.Items.Add(inputState);inputState.Enabled=false;
  menu.Items.Add(smart);smart.Click+=(s,e)=>Emit(smart.Checked?"smart-off":"studio");
  menu.Items.Add("打开协作导师",null,(s,e)=>Emit("studio"));
  menu.Items.Add("看一条示例",null,(s,e)=>Emit("test"));
  menu.Items.Add(mute);mute.Click+=(s,e)=>{HideCard();Emit("mute");};
  menu.Items.Add("停止跟随并退出",null,(s,e)=>{HideCard();Emit("off");});
  tray.ContextMenuStrip=menu;tray.DoubleClick+=(s,e)=>Emit("test");
  tray.Visible=!capture;
  timeout.Interval=20000;
  timeout.Tick+=(s,e)=>{if(copied||!Bounds.Contains(Cursor.Position)) HideCard();else timeout.Interval=3000;};
  follow.Interval=200;
  follow.Tick+=(s,e)=>{if(anchor!=null&&!anchor.Current())HideCard();};
  FormClosed+=(s,e)=>{tray.Visible=false;tray.Dispose();};
 }

 [DllImport("gdi32.dll")] static extern IntPtr CreateCompatibleDC(IntPtr dc);
 [DllImport("gdi32.dll")] static extern IntPtr SelectObject(IntPtr dc, IntPtr obj);
 [DllImport("gdi32.dll")] static extern bool DeleteObject(IntPtr obj);
 [DllImport("gdi32.dll")] static extern bool DeleteDC(IntPtr dc);
 [StructLayout(LayoutKind.Sequential,Pack=1)]
 struct Blend {public byte Op,Flags,Alpha,Format;}
 [DllImport("user32.dll",SetLastError=true)]
 static extern bool UpdateLayeredWindow(IntPtr hwnd,IntPtr screen,ref Point at,ref Size size,IntPtr dc,ref Point from,int key,ref Blend blend,int flags);
 readonly Rectangle[] hit=new Rectangle[10];
 const int close=1,quiet=2,details=3,copy=4,guide=5,known=6,skip=7,useful=8,interrupt=9;
 int hover,pressed;
 bool expanded,copied,failed;
 Action<string> copyText=Clipboard.SetText;
 Size rendered;
 bool checking;
 void DismissAfter(int ms){timeout.Stop();timeout.Interval=ms;timeout.Start();}
 static void Wing(Graphics g,float x,float y,float sz){
  var state=g.Save();g.TranslateTransform(x,y);g.ScaleTransform(sz/24,sz/24);
  using(var hi=new SolidBrush(mint))using(var lo=new SolidBrush(Color.FromArgb(58,172,163))){
   g.FillPolygon(hi,new Point[]{new Point(0,7),new Point(24,2),new Point(8,14)});
   g.FillPolygon(lo,new Point[]{new Point(8,14),new Point(24,2),new Point(11,19),new Point(8,22)});
   g.FillPolygon(hi,new Point[]{new Point(11,15),new Point(24,2),new Point(17,22)});
  }
  g.Restore(state);
 }
 static string Installed(string name){
  using(var face=new Font(name,16f,FontStyle.Regular,GraphicsUnit.Pixel))
   return face.Name==name?name:"Microsoft YaHei UI";
 }
 static readonly string bodyFamily=Installed("Noto Sans SC"),headingFamily=Installed("Noto Sans SC Medium");
 Font Face(float n,bool emphasis=false){
  string family=emphasis?headingFamily:bodyFamily;
  return new Font(family,n*scale,emphasis&&family=="Microsoft YaHei UI"?FontStyle.Bold:FontStyle.Regular,GraphicsUnit.Pixel);
 }
 GraphicsPath Round(Rectangle r,int radius){
  int d=2*radius;var p=new GraphicsPath();
  p.AddArc(r.Left,r.Top,d,d,180,90);p.AddArc(r.Right-d,r.Top,d,d,270,90);
  p.AddArc(r.Right-d,r.Bottom-d,d,d,0,90);p.AddArc(r.Left,r.Bottom-d,d,d,90,90);
  p.CloseFigure();return p;
 }
 void Fill(Graphics g,Rectangle r,int radius,Color c){
  using(var p=Round(r,px(radius)))using(var b=new SolidBrush(c))g.FillPath(b,p);
 }
 void Label(Graphics g,string text,Font font,Color color,Rectangle r,bool center=false){
  using(var format=new StringFormat())using(var b=new SolidBrush(color)){
   format.LineAlignment=StringAlignment.Center;
   if(center)format.Alignment=StringAlignment.Center;
   g.DrawString(text,font,b,r,format);
  }
 }
 int Measure(Graphics g,string text,Font font,int w){
  return (int)Math.Ceiling(g.MeasureString(text,font,w).Height)+px(2);
 }
 void Glyph(Graphics g,int id,Color color){
  Rectangle r=hit[id];var state=g.Save();
  g.TranslateTransform(r.Left+(id==copy?px(20):id==details?px(10):r.Width/2f),r.Top+r.Height/2f);
  g.ScaleTransform(scale,scale);
  using(var p=new Pen(color,1.6f)){
   p.StartCap=p.EndCap=LineCap.Round;p.LineJoin=LineJoin.Round;
   if(id==close){g.DrawLine(p,-5,-5,5,5);g.DrawLine(p,5,-5,-5,5);}
   if(id==details){int d=expanded?-1:1;g.DrawLines(p,new Point[]{new Point(-4,-2*d),new Point(0,2*d),new Point(4,-2*d)});}
   if(id==copy){
    if(copied)g.DrawLines(p,new Point[]{new Point(-6,0),new Point(-2,4),new Point(6,-5)});
    else{
     using(var a=Round(new Rectangle(-3,-3,9,10),2))g.DrawPath(p,a);
     g.DrawLines(p,new Point[]{new Point(-6,3),new Point(-6,-6),new Point(3,-6)});
    }
   }
   if(id==quiet){g.DrawBezier(p,-1,-7,-11,-4,-6,12,6,4);g.DrawBezier(p,6,4,0,4,-4,-2,-1,-7);}
  }
  g.Restore(state);
 }
 void Present(Bitmap bmp){
  var at=origin;
  var from=Point.Empty;var size=bmp.Size;
  var blend=new Blend{Alpha=255,Format=1};
  IntPtr dc=CreateCompatibleDC(IntPtr.Zero),h=bmp.GetHbitmap(Color.FromArgb(0)),old=SelectObject(dc,h);
  try{
   if(!UpdateLayeredWindow(Handle,IntPtr.Zero,ref at,ref size,dc,ref from,0,ref blend,2))
    throw new System.ComponentModel.Win32Exception(Marshal.GetLastWin32Error());
  }finally{SelectObject(dc,old);DeleteObject(h);DeleteDC(dc);}
 }
 void Render(){
  if(card==null)return;
  using(var title=Face(17,true))using(var regular=Face(16))using(var small=Face(14))
  using(var action=Face(14,true))using(var brand=new Font("Segoe UI",15*scale,FontStyle.Bold,GraphicsUnit.Pixel)){
   int pad=px(12),x=pad+px(18),top=pad+px(expanded?44:13);
   int w=Math.Min(px(expanded?406:436),anchor.Work.Width-px(40));
   int tw=w-px(expanded?36:113);
   int th,bh=0,rh=0,ch=0;
   using(Graphics m=CreateGraphics()){
    m.TextRenderingHint=System.Drawing.Text.TextRenderingHint.AntiAliasGridFit;
    th=Measure(m,card[2],title,tw);if(expanded)bh=Measure(m,card[4],regular,tw);
    if(expanded){rh=Measure(m,card[3],small,tw);ch=Measure(m,"核对  "+card[5],small,tw);}
   }
   int y=top+th+px(10),foot=y+bh+px(4)+(expanded?rh+ch+px(36):0);
   string options=card.Length>=12&&!preview?card[11]:"";
   bool allowSkip=expanded&&options.Contains("s"),allowVote=expanded&&options.Contains("v");
   hit[known]=hit[skip]=hit[useful]=hit[interrupt]=Rectangle.Empty;
   if(allowSkip||allowVote){
    if(allowSkip){
     hit[known]=new Rectangle(x,foot,px(105),px(31));
     hit[skip]=new Rectangle(x+px(110),foot,px(153),px(31));
    }
    if(allowVote){
     if(allowSkip)foot+=px(36);
     hit[useful]=new Rectangle(x,foot,px(96),px(31));
     hit[interrupt]=new Rectangle(x+px(102),foot,px(112),px(31));
    }
    foot+=px(40);
   }
   int h=expanded?foot+px(47)-pad:th+px(26);
   hit[close]=new Rectangle(pad+w-px(40),pad+px(7),px(30),px(30));
   hit[quiet]=preview?Rectangle.Empty:new Rectangle(pad+w-px(72),pad+px(7),px(30),px(30));
   hit[details]=new Rectangle(x-px(3),foot,px(86),px(32));
   hit[guide]=new Rectangle(x+px(86),foot,px(102),px(32));
   hit[copy]=new Rectangle(pad+w-px(120),foot,px(102),px(32));
   if(!expanded){
    hit[details]=new Rectangle(pad,pad,w-px(75),h);
    hit[close].Y=pad+(h-px(30))/2;
    if(!preview)hit[quiet].Y=hit[close].Y;
    else hit[quiet]=Rectangle.Empty;
    hit[copy]=hit[guide]=Rectangle.Empty;
   }
   using(var bmp=new Bitmap(w+2*pad,h+2*pad,System.Drawing.Imaging.PixelFormat.Format32bppPArgb)){
    origin=anchor.Place(bmp.Size,px(9),out pointer,out above);
    using(Graphics g=Graphics.FromImage(bmp)){
     g.SmoothingMode=SmoothingMode.AntiAlias;
     g.TextRenderingHint=System.Drawing.Text.TextRenderingHint.AntiAliasGridFit;
     for(int i=9;i>0;i--)Fill(g,new Rectangle(pad-px(i),pad-px(i)+px(2),w+px(i)*2,h+px(i)*2),16+i,Color.FromArgb(10,0,0,0));
     var surface=new Rectangle(pad,pad,w,h);
     using(var path=Round(surface,px(16)))
     using(var bg=new LinearGradientBrush(surface,Color.FromArgb(38,47,51),Color.FromArgb(29,31,36),48f))
     using(var line=new Pen(Color.FromArgb(78,87,92),scale*0.8f)){
      g.FillPath(bg,path);g.DrawPath(line,path);
     }
     if(pointer>=0){
      int by=above?surface.Bottom-1:surface.Top+1;
      int ty=by+(above?1:-1)*px(9);
      using(var b=new SolidBrush(mint))g.FillPolygon(b,new Point[]{new Point(pointer-px(7),by),new Point(pointer+px(7),by),new Point(pointer,ty)});
     }
     Wing(g,x-px(4),pad+(expanded?px(12):(h-px(20))/2),px(20));
     if(expanded){
     Label(g,"Wingtip",brand,mint,new Rectangle(x+px(26),pad+px(7),px(69),px(29)));
     string hint=hover==known?"本次运行略过这类":hover==skip?"仅此对话略过这类":hover==interrupt?"这次不该打扰":hover==useful?"记录你的反馈":hover==quiet?"本次会话静音":preview?"示例":card.Length>6&&card[6]=="draft"?"发送前":"协作建议";
     Label(g,hint,small,grey,new Rectangle(x+px(94),pad+px(7),px(192),px(30)));
     }
     foreach(int i in new[]{quiet,close}){
      if(hit[i].IsEmpty)continue;
      if(hover==i)Fill(g,hit[i],8,Color.FromArgb(28,255,255,255));
      Glyph(g,i,hover==i?ink:grey);
     }
     Label(g,card[2],title,hover==details&&!expanded?mint:ink,new Rectangle(expanded?x:x+px(26),top,tw,th));
     if(expanded){
      Fill(g,new Rectangle(x-px(4),y-px(3),tw+px(8),bh+px(6)),7,Color.FromArgb(20,132,235,208));
      Label(g,card[4],regular,mint,new Rectangle(x,y,tw,bh));
      int ey=y+bh+px(10);
      using(var p=new Pen(Color.FromArgb(65,255,255,255)))g.DrawLine(p,x,ey,x+tw,ey);
      Label(g,card[3],small,body,new Rectangle(x,ey+px(10),tw,rh));
      Label(g,"核对  "+card[5],small,grey,new Rectangle(x,ey+px(16)+rh,tw,ch));
     }
     if(expanded){
     foreach(int i in new[]{known,skip,useful,interrupt}){
      if(hit[i].IsEmpty)continue;
      Fill(g,hit[i],8,Color.FromArgb(hover==i?36:16,255,255,255));
      Label(g,i==known?"这类我会了":i==skip?"本对话略过这类":i==interrupt?"打扰了":"有帮助",small,hover==i?mint:body,hit[i],true);
     }
     Color secondary=hover==details?mint:grey;
     Glyph(g,details,secondary);
     Label(g,expanded?"收起":"为什么",small,secondary,new Rectangle(x+px(17),foot,px(68),px(32)));
     Label(g,"看做法",action,hover==guide?mint:ink,hit[guide],true);
     Fill(g,hit[copy],10,hover==copy?Color.FromArgb(171,248,227):mint);
     Glyph(g,copy,dark);
     Label(g,copied?"已复制":failed?"重试复制":"复制建议",action,dark,new Rectangle(hit[copy].Left+px(29),foot,px(64),px(32)),true);
    }
    }
    rendered=bmp.Size;
    if(!capture)Present(bmp);
    else if(!checking)bmp.Save(expanded?"expanded.png":"preview.png",System.Drawing.Imaging.ImageFormat.Png);
   }
  }
 }
 int Target(Point pos){for(int i=1;i<hit.Length;i++)if(hit[i].Contains(pos))return i;return 0;}
 void Hover(int n){if(n!=hover){hover=n;Cursor=n==0?Cursors.Default:Cursors.Hand;Render();}}
 protected override void OnMouseMove(MouseEventArgs e){Hover(Target(e.Location));}
 protected override void OnMouseLeave(EventArgs e){Hover(0);}
 protected override void OnMouseDown(MouseEventArgs e){if(e.Button==MouseButtons.Left)pressed=Target(e.Location);}
 protected override void OnMouseUp(MouseEventArgs e){
  int id=pressed;pressed=0;
  if(card==null||e.Button!=MouseButtons.Left||Target(e.Location)!=id)return;
  if(id>=known&&id<=interrupt&&expanded&&card.Length>=12&&!hit[id].IsEmpty){
   Emit("feedback|"+(id==known?"known":id==skip?"skip":id==interrupt?"interrupt":"useful")+"|"+card[10]);
   HideCard();return;
  }
  if(id==close)HideCard();
  if(id==quiet&&!preview){Emit("thread");HideCard();}
  if(id==details){expanded=!expanded;Render();DismissAfter(30000);}
  if(id==guide){Emit("guide|"+card[1].Substring(card[1].Length-3));HideCard();return;}
  if(id==copy){
   try{copyText(card[4]);copied=true;failed=false;DismissAfter(1300);}
   catch(ExternalException){failed=true;copied=false;}
   Render();
  }
 }
 // Exercise the actual hit regions in preview mode without moving the pointer.
 void Tap(int id){
  var r=hit[id];var e=new MouseEventArgs(MouseButtons.Left,1,r.Left+r.Width/2,r.Top+r.Height/2,0);
  OnMouseDown(e);OnMouseUp(e);
 }
 void Card(string[] a){
  int token=++epoch;
  var before=GetForegroundWindow();
  var basic=global::Anchor.Get(false);
  if(capture){
   basic.Kind="caret";basic.Caret=new Rectangle(basic.Work.Left+px(190),basic.Work.Bottom-px(100),1,px(20));
   Display(a,basic,before);return;
  }
  if(basic.Window==IntPtr.Zero){
   if(a.Length>6&&a[6]=="draft"&&!a[1].StartsWith("体验")){Emit("skipped");return;}
   Display(a,basic,before);return;
  }
  // Keep tray and edit cancellation responsive even if the accessibility provider stalls.
  var fallback=new System.Windows.Forms.Timer();fallback.Interval=460;
  fallback.Tick+=(sender,e)=>{
   fallback.Stop();fallback.Dispose();
   if(token==epoch){epoch++;Display(a,basic,before);}
  };
  fallback.Start();
  ThreadPool.QueueUserWorkItem(delegate{
   try{
    int start=-1,count=0,total=0;
    if(a.Length>=10&&a[6]=="draft"&&(!int.TryParse(a[7],out start)||!int.TryParse(a[8],out count)||!int.TryParse(a[9],out total)))start=-1;
    var found=global::Anchor.Get(true,start,count,total);
    BeginInvoke((Action)(()=>{
     if(token!=epoch)return;
     epoch++;fallback.Stop();fallback.Dispose();
     Display(a,found.Window==basic.Window?found:basic,before);
    }));
   }catch{}
  });
 }
 void Display(string[] a,Anchor place,IntPtr before){
  if(!capture&&!place.Current()){Emit("skipped");return;}
  anchor=place;
  if(!capture&&anchor.Window!=IntPtr.Zero)scale=anchor.Dpi/96f;
  card=a;preview=a[1].StartsWith("体验");expanded=copied=failed=false;hover=pressed=0;
  Render();
  if(capture){
   var compact=rendered;Tap(details);
   if(!expanded||rendered.Height<=compact.Height)throw new InvalidOperationException("cannot expand");
   Emit("dpi="+(scale*96)+" compact="+compact+" expanded="+rendered);
   checking=true;Tap(details);
   if(expanded||rendered!=compact)throw new InvalidOperationException("cannot collapse");
   Tap(details);string saved=null;copyText=s=>saved=s;Tap(copy);
   if(!copied||saved!=a[4])throw new InvalidOperationException("copy");
   Tap(close);
   if(card!=null)throw new InvalidOperationException("close");
   card=a;preview=false;copied=false;Render();Tap(quiet);
   if(card!=null)throw new InvalidOperationException("quiet");
   card=a;preview=true;expanded=false;Render();Tap(details);Tap(guide);
   if(card!=null)throw new InvalidOperationException("guide");
   if(a.Length>=12){
    foreach(int i in new[]{known,skip,useful,interrupt}){
     card=a;preview=false;expanded=true;Render();
     if(hit[i].IsEmpty)continue;
     Tap(i);
     if(card!=null)throw new InvalidOperationException("feedback button");
    }
   }
   Emit("controls-ok "+headingFamily+" / "+bodyFamily);
  }
  else{
   Show();DismissAfter(14500);
   if(!Visible||Size!=rendered||Bounds.Location!=origin||!anchor.Work.Contains(Bounds)||(!anchor.Caret.IsEmpty&&Bounds.IntersectsWith(anchor.Caret))||(!anchor.Phrase.IsEmpty&&Bounds.IntersectsWith(anchor.Phrase))){Emit("display-error");HideCard();return;}
   if(anchor.Window!=IntPtr.Zero)follow.Start();
   Emit("placed|"+anchor.Kind);
   Emit(GetForegroundWindow()==before?"focus-ok":"focus-changed");
  }
  Emit("shown");
 }
 void receive(string line){
  var a=Array.ConvertAll(line.Split('|'),s=>Encoding.UTF8.GetString(Convert.FromBase64String(s)));
  if(a[0]=="card")Card(a);
  if(a[0]=="clear")HideCard();
  if(a[0]=="status"){
   status.Text="Wingtip · "+a[1]+" · "+a[2]+" 个会话";
   tray.Text=status.Text+" · 新消息 "+a[3]+" · 提醒 "+a[4];
   if(a.Length>=8){drafts.Checked=a[5]=="1";inputState.Text="输入提示 · "+a[6];recall.Enabled=a[7]=="1";}
   restore.Enabled=a.Length>8&&a[8]=="1";
   smart.Checked=a.Length>9&&a[9]=="1";
   smart.Text=smart.Checked?"智能提醒 · "+(a.Length>10?a[10]:"已开启")+"（点击关闭）":"智能提醒 · 在协作导师设置";
   mute.Text=a[1]=="静音中"?"恢复提醒":"静音所有提醒";
  }
  if(a[0]=="exit"){tray.Visible=false;Close();Application.ExitThread();}
 }
 [STAThread] static void Main(string[] args){
  SetProcessDpiAwarenessContext(new IntPtr(-4));
  if(args.Length==1&&args[0]=="--anchor"){
   global::Anchor.Check();Console.WriteLine("layout-ok "+global::Anchor.Get(true).Description());return;
  }
  Application.EnableVisualStyles();Application.SetCompatibleTextRenderingDefault(false);
  bool owner;bool capture=args.Length==1&&args[0]=="--preview";
  bool isolated=args.Length==1&&args[0]=="--isolated"&&!String.IsNullOrEmpty(Environment.GetEnvironmentVariable("WINGTIP_DATA"));
  using(var mutex=new Mutex(true,capture?"Local\\WingtipPreview":isolated?"Local\\WingtipCheck":"Local\\WingtipDesktop11",out owner)){
   if(!owner)return;
   using(var c=new Coach(capture)){
    IntPtr handle=c.Handle;
    var reader=new Thread(()=>{
     try{
      c.Emit("ready");
      string s;
      while((s=Console.ReadLine())!=null){string local=s;c.BeginInvoke((Action)(()=>c.receive(local)));}
      c.BeginInvoke((Action)(()=>Application.ExitThread()));
     }catch{Application.Exit();}
    });
    reader.IsBackground=true;reader.Start();
    Application.Run();c.tray.Visible=false;c.tray.Dispose();
   }
  }
 }
}