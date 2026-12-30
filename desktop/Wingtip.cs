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
 static readonly Color mint=Color.FromArgb(132,235,208), ink=Color.FromArgb(22,23,26),
  grey=Color.FromArgb(80,87,97), soft=Color.FromArgb(239,242,245), edge=Color.FromArgb(216,220,225);
 readonly NotifyIcon tray=new NotifyIcon();
 readonly System.Windows.Forms.Timer timeout=new System.Windows.Forms.Timer();
 readonly ToolStripMenuItem status=new ToolStripMenuItem("正在连接 Wingtip");
 readonly ToolStripMenuItem mute=new ToolStripMenuItem("静音所有提醒");
 readonly ToolStripMenuItem drafts=new ToolStripMenuItem("输入时提醒 · 仅当前授权项目");
 readonly ToolStripMenuItem recall=new ToolStripMenuItem("回看上一条提醒");
 readonly ToolStripMenuItem restore=new ToolStripMenuItem("恢复本次略过的主题");
 readonly ToolStripMenuItem smart=new ToolStripMenuItem("智能提醒 · 未开启");
 readonly ToolStripMenuItem inputState=new ToolStripMenuItem("草稿未开启");
 readonly ToolStripMenuItem autoPlace=new ToolStripMenuItem("恢复自动定位");
 bool positionOnly,dragging,diagnostics;
 static bool Evidence(string[] a){return a!=null&&a.Length>14&&a[14]=="evidence";}
 bool Automatic{get{return Evidence(card);}}
 bool Fixed{get{return pinned!=null&&!Automatic;}}
 Point down,grab;
 Screen pinned;
 int pinX,pinY;
 float scale;
 [DllImport("user32.dll")] static extern IntPtr MonitorFromPoint(Point pt,uint flags);
 [DllImport("shcore.dll")] static extern int GetDpiForMonitor(IntPtr monitor,int type,out uint x,out uint y);
 static float ScaleFor(Screen screen){
  uint x,y;
  return GetDpiForMonitor(MonitorFromPoint(screen.Bounds.Location,2),0,out x,out y)==0?x/96f:1f;
 }
 static int Limit(int n,int max){return Math.Max(0,Math.Min(n,max));}
 Rectangle Work{get{return Fixed?pinned.WorkingArea:anchor.Work;}}
 Point PinnedAt(Size size){
  var w=Work;
  return new Point(w.Left+(int)Math.Round((w.Width-size.Width)*pinX/10000.0),
                   w.Top+(int)Math.Round((w.Height-size.Height)*pinY/10000.0));
 }
 void SetPosition(string value){
  pinned=null;
  var fields=value.Split(',');
  int n,x,y;
  var screens=Screen.AllScreens;
  if(fields.Length==3&&int.TryParse(fields[0],out n)&&int.TryParse(fields[1],out x)&&int.TryParse(fields[2],out y)&&n>=0&&x>=0&&x<=10000&&y>=0&&y<=10000){
   pinned=n<screens.Length?screens[n]:Screen.PrimaryScreen;pinX=x;pinY=y;
  }
  autoPlace.Enabled=pinned!=null;
 }
 string PositionValue(){
  return pinned==null?"auto":Math.Max(0,Array.IndexOf(Screen.AllScreens,pinned))+","+pinX+","+pinY;
 }
 void DragTo(Point at){
  if(pressed!=details||card==null||Automatic)return;
  if(!dragging){
   var threshold=SystemInformation.DragSize;
   if(Math.Abs(at.X-down.X)<threshold.Width&&Math.Abs(at.Y-down.Y)<threshold.Height)return;
   dragging=true;timeout.Stop();Cursor=Cursors.SizeAll;
  }
  var next=Screen.FromPoint(at);
  bool changed=!next.Equals(pinned);
  if(changed){
   float ratio=ScaleFor(next)/scale;
   scale*=ratio;pinned=next;
   grab=new Point((int)(grab.X*ratio),(int)(grab.Y*ratio));
   Render();
  }
  var w=Work;
  int dx=Math.Max(1,w.Width-rendered.Width),dy=Math.Max(1,w.Height-rendered.Height);
  pinX=(int)Math.Round(10000.0*Limit(at.X-grab.X-w.Left,dx)/dx);
  pinY=(int)Math.Round(10000.0*Limit(at.Y-grab.Y-w.Top,dy)/dy);
  origin=PinnedAt(rendered);
  if(changed){
   DrawCard(true);
  }else if(!capture)Location=origin;
 }
 void Drop(){
  dragging=false;pressed=0;autoPlace.Enabled=true;
  Cursor=Cursors.Hand;
  if(!capture)Capture=false;
  Render();DismissAfter(16000);Emit("position|"+PositionValue());Emit("placed|fixed");
 }
 Anchor anchor;
 Point origin;
 readonly System.Windows.Forms.Timer follow=new System.Windows.Forms.Timer();
 int epoch;
 bool tracking;
 int trackingTicks;
 int pointer=-1;
 bool above=true;
 readonly bool capture;
 string[] card;
 bool preview;
 protected override bool ShowWithoutActivation {get{return true;}}
 protected override CreateParams CreateParams {get{CreateParams p=base.CreateParams;p.ExStyle|=0x08000000 | 0x80 | 0x80000;return p;}}
 int px(int n){return (int)Math.Round(n*scale);}
 void Emit(string text){Console.WriteLine(text);Console.Out.Flush();}
 void HideCard(){if(!capture)anchor=null;dragging=false;pressed=0;if(Capture)Capture=false;epoch++;follow.Stop();timeout.Stop();Hide();card=null;pressed=hover=0;if(positionOnly)Emit("closed");}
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
  menu.Items.Add(autoPlace);autoPlace.Enabled=false;
  autoPlace.Click+=(s,e)=>{HideCard();SetPosition("auto");Emit("position|auto");};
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
  follow.Tick+=(s,e)=>{
   if(anchor==null||!anchor.Current()){HideCard();return;}
   if(dragging||Fixed||anchor.Kind!="message"||++trackingTicks%2!=0||tracking)return;
   tracking=true;
   var target=anchor;
   ThreadPool.QueueUserWorkItem(delegate{
    bool valid=target.MessageCurrent();
    try{BeginInvoke((Action)(()=>{tracking=false;if(anchor==target&&!Fixed&&!valid&&Visible){Emit("target-lost");HideCard();}}));}catch{}
   });
  };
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
  g.TranslateTransform(r.Left+(id==copy&&expanded?px(20):id==details?px(10):r.Width/2f),r.Top+r.Height/2f);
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
 void Render(){DrawCard(false);}
 void DrawCard(bool duringDrag){
  if(card==null)return;
  Array.Clear(hit,0,hit.Length);
  bool cue=!expanded&&card.Length>12&&card[12]=="cue";
  using(var regular=Face(18))using(var small=Face(15))using(var action=Face(14,true)){
   int pad=px(13),x=pad+px(17),top=pad+px(expanded?46:13);
   int available=Work.Width-2*pad-px(16);
   if(!Fixed&&anchor.Frame.Width>=px(360))available=Math.Min(available,anchor.Frame.Width-2*pad-px(8));
   int w=Math.Min(px(436),available);
   int tw=w-px(expanded?34:59);
   string next=positionOnly?card[4]:"“"+card[4]+"”";
   int th,bh,rh=0,ch=0;
   using(Graphics m=CreateGraphics()){
    m.TextRenderingHint=System.Drawing.Text.TextRenderingHint.AntiAliasGridFit;
    if(!expanded){
     int natural=(int)Math.Ceiling(Math.Max(m.MeasureString(card[2],regular).Width,cue?0:m.MeasureString(next,regular).Width));
     tw=Math.Min(tw,Math.Max(px(180),natural+px(4)));w=tw+px(59);
    }
    th=Measure(m,card[2],regular,tw);bh=cue?0:Measure(m,next,regular,tw);
    if(expanded){rh=Measure(m,card[3],small,tw);ch=Measure(m,"核对  "+card[5],small,tw);}
   }
   int y=top+th+(cue?0:px(5)),end=y+bh,foot=end+rh+ch+px(35);
   int right=pad+w,inner=w-px(34);
   if(expanded){
    string options=card.Length>=12&&!preview?card[11]:"";
    foreach(char flag in new[]{'s','v'}){
     if(!options.Contains(flag.ToString()))continue;
     int half=(inner-px(8))/2;
     hit[flag=='s'?known:useful]=new Rectangle(x,foot,half,px(33));
     hit[flag=='s'?skip:interrupt]=new Rectangle(x+half+px(8),foot,half,px(33));
     foot+=px(40);
    }
    hit[details]=new Rectangle(x,foot,px(72),px(34));
    hit[guide]=new Rectangle(x+px(74),foot,inner-px(182),px(34));
    hit[copy]=new Rectangle(right-px(122),foot,px(105),px(34));
    if(!preview)hit[quiet]=new Rectangle(right-px(72),pad+px(7),px(30),px(30));
   }
   int h=expanded?foot+px(48)-pad:Math.Max(px(cue?52:78),end+px(13)-pad);
   hit[close]=new Rectangle(right-px(38),pad+px(7),px(30),px(30));
   if(!expanded){
    if(!cue&&!positionOnly)hit[copy]=new Rectangle(right-px(38),pad+px(39),px(30),px(30));
    hit[details]=new Rectangle(pad,pad,w-px(39),h);
   }
   using(var bmp=new Bitmap(w+2*pad,h+2*pad,System.Drawing.Imaging.PixelFormat.Format32bppPArgb)){
    origin=anchor.Place(bmp.Size,px(7),out pointer,out above);
    // A sent message has no verified span in the editor. Never point at unrelated text.
    if(anchor.Kind!="message"&&(card[6]!="draft"||anchor.Phrase.IsEmpty&&anchor.Caret.IsEmpty))pointer=-1;
    if(Fixed){origin=PinnedAt(bmp.Size);pointer=-1;}
    else if(positionOnly)origin=new Point(Work.Left+(Work.Width-bmp.Width)/2,Work.Top+(Work.Height-bmp.Height)/5);
    using(Graphics g=Graphics.FromImage(bmp)){
     g.SmoothingMode=SmoothingMode.AntiAlias;
     g.TextRenderingHint=System.Drawing.Text.TextRenderingHint.AntiAliasGridFit;
     var surface=new Rectangle(pad,pad,w,h);
     for(int i=10;i>0;i--)Fill(g,new Rectangle(pad-px(i),pad-px(i)+px(2),w+px(i)*2,h+px(i)*2),18+i,Color.FromArgb(2+(10-i),10,17,26));
     using(var shape=Round(surface,px(18)))using(var line=new Pen(edge,scale*.8f)){
      g.FillPath(Brushes.White,shape);g.DrawPath(line,shape);
      if(pointer>=0){
       int by=above?surface.Bottom:surface.Top,dir=above?1:-1;
       var points=new[]{new Point(pointer-px(10),by-dir*px(1)),new Point(pointer,by+dir*px(9)),new Point(pointer+px(10),by-dir*px(1))};
       g.FillPolygon(Brushes.White,points);g.DrawLines(line,points);
      }
     }
     Label(g,card[2],regular,ink,new Rectangle(x,top,tw,th));
     if(!cue)Label(g,next,regular,ink,new Rectangle(x,y,tw,bh));
     if(expanded){
      string hint=hover==known?"本次运行略过这类":hover==skip?"仅此对话略过这类":hover==quiet?"本次会话静音":preview?"示例":card[6]=="draft"?"发送前":"发送后";
      Label(g,"Wingtip   ·   "+hint,small,grey,new Rectangle(x,pad+px(6),inner-px(62),px(30)));
      using(var line=new Pen(edge,scale))g.DrawLine(line,x,end+px(10),x+inner,end+px(10));
      Label(g,card[3],small,grey,new Rectangle(x,end+px(18),inner,rh));
      Label(g,"核对  "+card[5],small,grey,new Rectangle(x,end+rh+px(23),inner,ch));
      foreach(int i in new[]{known,skip,useful,interrupt}){
       if(hit[i].IsEmpty)continue;
       Fill(g,hit[i],9,hover==i?edge:soft);
       Label(g,i==known?"这类我会了":i==skip?"本对话略过这类":i==interrupt?"打扰了":"有帮助",action,ink,hit[i],true);
      }
      Glyph(g,details,grey);
      Label(g,"收起",small,grey,new Rectangle(x+px(23),foot,px(48),px(34)));
      Label(g,"看做法",action,hover==guide?grey:ink,hit[guide],true);
      Fill(g,hit[copy],10,hover==copy?grey:ink);
      Glyph(g,copy,Color.White);
      Label(g,copied?"已复制":failed?"重试复制":"复制建议",action,Color.White,new Rectangle(hit[copy].Left+px(30),foot,px(70),px(34)),true);
     }
     if(expanded||hover!=0||copied||failed){
      foreach(int i in new[]{quiet,close,copy}){
       if(hit[i].IsEmpty||i==copy&&expanded)continue;
       if(hover==i)Fill(g,hit[i],9,soft);
       if(i==copy&&failed)Label(g,"重试",action,ink,hit[i],true);
       else Glyph(g,i,hover==i?ink:grey);
      }
     }
    }
    rendered=bmp.Size;
    if(!capture){if(Fits()&&(!Automatic||pointer>=0)&&(!dragging||duringDrag))Present(bmp);}
    else if(!checking)bmp.Save(expanded?"expanded.png":"preview.png",System.Drawing.Imaging.ImageFormat.Png);
   }
  }
 }
 int Target(Point pos){for(int i=1;i<hit.Length;i++)if(hit[i].Contains(pos))return i;return 0;}
 void Hover(int n){if(n!=hover){hover=n;Cursor=n==0?Cursors.Default:Cursors.Hand;Render();}}
 protected override void OnMouseMove(MouseEventArgs e){
  if(pressed==details&&e.Button==MouseButtons.Left)DragTo(new Point(origin.X+e.X,origin.Y+e.Y));
  if(!dragging)Hover(Target(e.Location));
 }
 protected override void OnMouseLeave(EventArgs e){if(!dragging)Hover(0);}
 protected override void OnMouseDown(MouseEventArgs e){
  if(e.Button!=MouseButtons.Left||card==null)return;
  pressed=Target(e.Location);
  if(pressed==details||expanded&&pressed==0){
   if(pressed==0)pressed=details;
   grab=e.Location;down=new Point(origin.X+grab.X,origin.Y+grab.Y);
   if(!capture)Capture=true;
  }
 }
 protected override void OnMouseCaptureChanged(EventArgs e){
  base.OnMouseCaptureChanged(e);
  if(!Capture&&dragging)Drop();
 }
 protected override void OnMouseUp(MouseEventArgs e){
  if(dragging){Drop();return;}
  int id=pressed;pressed=0;
  if(!capture&&Capture)Capture=false;
  if(positionOnly&&id==details)return;
  if(card==null||e.Button!=MouseButtons.Left||Target(e.Location)!=id)return;
  if(id>=known&&id<=interrupt&&expanded&&card.Length>=12&&!hit[id].IsEmpty){
   Emit("feedback|"+(id==known?"known":id==skip?"skip":id==interrupt?"interrupt":"useful")+"|"+card[10]);
   HideCard();return;
  }
  if(id==close)HideCard();
  if(id==quiet&&!preview){Emit("thread");HideCard();}
  if(id==details){
   expanded=!expanded;Render();
   if(expanded&&(!Fits()||Automatic&&pointer<0)){
    expanded=false;Render();return;
   }
   DismissAfter(30000);
  }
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
  var basic=positionOnly?new Anchor():global::Anchor.Get(false);
  if(capture){
   basic.Kind="caret";basic.Caret=new Rectangle(basic.Work.Left+px(190),basic.Work.Bottom-px(100),1,px(20));
   Display(a,basic,before);return;
  }
  if(positionOnly){
   basic.Work=basic.Frame=Screen.PrimaryScreen.WorkingArea;
   Display(a,basic,before);return;
  }
  bool strict=Evidence(a);
  if(strict&&diagnostics)Emit("initial "+basic.Description());
  if(strict&&(basic.Window==IntPtr.Zero||String.IsNullOrWhiteSpace(a[13]))){Emit("unlocated");Emit("skipped");return;}
  if(basic.Window==IntPtr.Zero){
   if(a.Length>6&&a[6]=="draft"&&!a[1].StartsWith("体验")){Emit("skipped");return;}
   Display(a,basic,before);return;
  }
  if(pinned!=null&&!strict){Display(a,basic,before);return;}
  // Keep tray and edit cancellation responsive even if the accessibility provider stalls.
  var fallback=new System.Windows.Forms.Timer();fallback.Interval=strict?2200:800;
  fallback.Tick+=(sender,e)=>{
   fallback.Stop();fallback.Dispose();
   if(token==epoch){epoch++;if(strict){Emit("unlocated");Emit("skipped");}else Display(a,basic,before);}
  };
  fallback.Start();
  ThreadPool.QueueUserWorkItem(delegate{
   try{
    int start=-1,count=0,total=0;
    if(a.Length>=10&&a[6]=="draft"&&(!int.TryParse(a[7],out start)||!int.TryParse(a[8],out count)||!int.TryParse(a[9],out total)))start=-1;
    var found=global::Anchor.Get(true,start,count,total,a.Length>13&&a[13].Length>0);
    if(a.Length>13&&a[6]=="sent"&&found.Window==basic.Window){
     found.AttachMessage(a[13],strict&&a.Length>15?a[15]:"");
     // Electron sometimes rebuilds the accessibility tree while a reply is laid out.
     if(strict&&found.Kind!="message"&&found.Current()&&found.Result!="ambiguous"){
      Thread.Sleep(200);found.AttachMessage(a[13],strict&&a.Length>15?a[15]:"");
     }
    }
    BeginInvoke((Action)(()=>{
     if(token!=epoch)return;
     epoch++;fallback.Stop();fallback.Dispose();
     if(strict&&diagnostics)Emit("lookup "+found.Result+" "+found.Description());
     if(strict&&(found.Window!=basic.Window||found.Kind!="message")){Emit("unlocated");Emit("skipped");return;}
     Display(a,found.Window==basic.Window?found:basic,before);
    }));
   }catch{}
  });
 }
 bool Fits(){
  var rect=new Rectangle(origin,rendered);
  if(Fixed)return Work.Contains(rect);
  return Work.Contains(rect)&&(anchor.Caret.IsEmpty||!rect.IntersectsWith(anchor.Caret))&&
   (anchor.Phrase.IsEmpty||!rect.IntersectsWith(anchor.Phrase))&&(anchor.Editor.IsEmpty||!rect.IntersectsWith(anchor.Editor));
 }
 void Display(string[] a,Anchor place,IntPtr before){
  if(!capture&&!place.Current()){Emit("skipped");return;}
  anchor=place;
  card=a;
  if(!capture)scale=Fixed?ScaleFor(pinned):anchor.Window!=IntPtr.Zero?anchor.Dpi/96f:ScaleFor(Screen.PrimaryScreen);
  preview=a[1].StartsWith("体验");expanded=copied=failed=false;hover=pressed=0;
  Render();
  if(!capture&&!Fixed&&anchor.Kind=="message"&&(pointer<0||!Fits())){
   if(Automatic){if(diagnostics)Emit("placement "+origin+" "+rendered+" "+anchor.Phrase);Emit("unlocated");Emit("skipped");HideCard();return;}
   anchor.Phrase=Rectangle.Empty;
   anchor.Kind=!anchor.Caret.IsEmpty?"caret":!anchor.Editor.IsEmpty?"editor":"window";
   Render();
  }
  if(capture){
   var compact=rendered;
   if(!hit[copy].IsEmpty){
    string quick=null;copyText=s=>quick=s;checking=true;Tap(copy);
    if(!copied||quick!=a[4]||expanded)throw new InvalidOperationException("inline copy");
    copied=checking=false;
   }
   Tap(details);
   if(!expanded||rendered.Height<=compact.Height)throw new InvalidOperationException("cannot expand");
   Emit("dpi="+(scale*96)+" compact="+compact+" expanded="+rendered);
   checking=true;Tap(details);
   if(expanded||rendered!=compact)throw new InvalidOperationException("cannot collapse");
   Tap(details);string saved=null;copyText=s=>saved=s;Tap(copy);
   if(!copied||saved!=a[4])throw new InvalidOperationException("copy");
   Tap(close);
   if(card!=null)throw new InvalidOperationException("close");
   card=a;preview=false;copied=false;expanded=true;Render();Tap(quiet);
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
   // Feed only our own event handlers. Never move the system cursor or type.
   card=a;preview=true;expanded=false;Render();
   var area=Screen.PrimaryScreen.WorkingArea;
   var target=new Point(area.Left+area.Width/5,area.Top+area.Height/5);
   var start=hit[details].Location;start.Offset(px(18),px(17));
   OnMouseDown(new MouseEventArgs(MouseButtons.Left,1,start.X,start.Y,0));
   OnMouseMove(new MouseEventArgs(MouseButtons.Left,0,target.X-origin.X+start.X,target.Y-origin.Y+start.Y,0));
   OnMouseUp(new MouseEventArgs(MouseButtons.Left,1,start.X,start.Y,0));
   if(pinned==null||expanded||pointer!=-1||Math.Abs(origin.X-target.X)>1||Math.Abs(origin.Y-target.Y)>1)throw new Exception("drag");
   var savedPin=PositionValue();SetPosition("auto");SetPosition(savedPin);Render();
   if(!Fits()||Math.Abs(origin.X-target.X)>1||Math.Abs(origin.Y-target.Y)>1)throw new Exception("restore pin");
   Emit("drag-ok "+origin+" "+savedPin);
   SetPosition("auto");Render();if(pinned!=null||!Fits())throw new Exception("resume auto");
   Emit("controls-ok "+headingFamily+" / "+bodyFamily);
  }
  else{
   if(!Fits()){Emit("skipped");HideCard();return;}
   Show();DismissAfter(Math.Min(30000,Math.Max(14500,(card[2].Length+card[4].Length)*180)));
   if(!Visible||Size!=rendered||Bounds.Location!=origin||!Fits()){Emit("display-error");HideCard();return;}
   if(anchor.Window!=IntPtr.Zero)follow.Start();
   Emit("placed|"+(Fixed?"fixed":anchor.Kind));
   if(Automatic)Emit("match|"+anchor.Phrase.X+","+anchor.Phrase.Y+","+anchor.Phrase.Width+","+anchor.Phrase.Height+"|"+Bounds.X+","+Bounds.Y+","+Bounds.Width+","+Bounds.Height+"|"+(Bounds.X+pointer)+"|"+anchor.Dpi);
   if(positionOnly)Emit("geometry|"+origin.X+","+origin.Y+","+rendered.Width+","+rendered.Height+","+Work.Left+","+Work.Top+","+Work.Width+","+Work.Height);
   Emit(GetForegroundWindow()==before?"focus-ok":"focus-changed");
  }
  Emit("shown");
 }
 void receive(string line){
  var a=Array.ConvertAll(line.Split('|'),s=>Encoding.UTF8.GetString(Convert.FromBase64String(s)));
  if(a[0]=="position"&&!dragging){SetPosition(a[1]);if(card!=null&&!Automatic)HideCard();}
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
  bool position=args.Length==1&&args[0]=="--position";
  bool owner;bool capture=args.Length==1&&args[0]=="--preview";
  bool isolated=args.Length==1&&args[0]=="--isolated"&&!String.IsNullOrEmpty(Environment.GetEnvironmentVariable("WINGTIP_DATA"));
  using(var mutex=new Mutex(true,position?"Local\\WingtipPosition":capture?"Local\\WingtipPreview":isolated?"Local\\WingtipCheck":"Local\\WingtipDesktop11",out owner)){
   if(!owner)return;
   using(var c=new Coach(capture)){
    c.diagnostics=isolated;c.positionOnly=position;if(position)c.tray.Visible=false;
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