using System;
using System.Drawing;
using System.Diagnostics;
using System.Windows.Automation;
using System.Windows.Automation.Text;
using System.Runtime.InteropServices;
using System.Windows.Forms;
using System.Text;

// Only geometry. Never ask UI Automation for the editor's value, title or selection text.
sealed class Anchor {
 public IntPtr Window;
 public Rectangle Editor, Caret, Frame, Work, Phrase;
 public string Kind="screen";
 public int Dpi=96;
 [StructLayout(LayoutKind.Sequential)] struct Box {
  public int x,y,r,b;
  public Rectangle Rect(){return Rectangle.FromLTRB(x,y,r,b);}
 }
 [StructLayout(LayoutKind.Sequential)] struct Gui {
  public int size,flags;
  public IntPtr active,focus,capture,menu,move,caret;
  public Box box;
 }
 [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
 [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h,out int pid);
 [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h,out Box b);
 [DllImport("user32.dll")] static extern bool GetGUIThreadInfo(uint id, ref Gui info);
 [DllImport("user32.dll")] static extern bool ClientToScreen(IntPtr h,ref Point p);
 [DllImport("user32.dll")] static extern int GetDpiForWindow(IntPtr h);
 [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
 [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
 [DllImport("oleacc.dll")] static extern int AccessibleObjectFromWindow(IntPtr hwnd,uint id,ref Guid iid,[MarshalAs(UnmanagedType.Interface)]out object obj);
 static bool Codex(int pid){
  try{
   using(var p=Process.GetProcessById(pid)){
    var n=p.ProcessName.ToLowerInvariant();
    if(n!="codex"&&n!="chatgpt")return false;
    var path=p.MainModule.FileName.ToLowerInvariant();
    return path.Contains(@"\windowsapps\openai.codex_")&&path.EndsWith(@"\app\"+n+".exe");
   }
  }catch{return false;}
 }
 static Rectangle Bounds(System.Windows.Rect r){
  if(r.IsEmpty||Double.IsInfinity(r.X)||Double.IsInfinity(r.Y))return Rectangle.Empty;
  return new Rectangle((int)r.X,(int)r.Y,Math.Max(1,(int)r.Width),Math.Max(1,(int)r.Height));
 }
 bool ValidCaret(Rectangle r){return r.Height>=5&&r.Height<=Dpi&&r.Width<=Dpi&&Frame.Contains(r);}
 static Rectangle NativeCaret(Gui g){
  if(g.caret!=IntPtr.Zero){
   var p=g.box.Rect().Location;
   if(ClientToScreen(g.caret,ref p))return new Rectangle(p,new Size(Math.Max(1,g.box.r-g.box.x),g.box.b-g.box.y));
  }
  if(g.focus==IntPtr.Zero)return Rectangle.Empty;
  object o=null;
  try{
   var guid=typeof(Accessibility.IAccessible).GUID;
   if(AccessibleObjectFromWindow(g.focus,0xFFFFFFF8,ref guid,out o)==0&&o!=null){
    int x,y,w,h;((Accessibility.IAccessible)o).accLocation(out x,out y,out w,out h,0);
    return new Rectangle(x,y,Math.Max(w,1),h);
   }
  }catch{}finally{if(o!=null&&Marshal.IsComObject(o))Marshal.ReleaseComObject(o);}
  return Rectangle.Empty;
 }
 // Move endpoints of a cloned range only. No Select, ScrollIntoView or GetText.
 internal static Rectangle Locate(TextPattern pattern,int start,int count,int total,Rectangle bounds){
  if(start<0||count<1||total<1||start+count>total||total>400)return Rectangle.Empty;
  var doc=pattern.DocumentRange;
  var span=doc.Clone();
  var a=TextPatternRangeEndpoint.Start;var b=TextPatternRangeEndpoint.End;
  span.MoveEndpointByRange(b,doc,a);
  if(span.MoveEndpointByUnit(b,TextUnit.Character,total)!=total||span.CompareEndpoints(b,doc,b)!=0)return Rectangle.Empty;
  if(span.MoveEndpointByUnit(a,TextUnit.Character,start)!=start)return Rectangle.Empty;
  span.MoveEndpointByRange(b,span,a);
  if(span.MoveEndpointByUnit(b,TextUnit.Character,count)!=count)return Rectangle.Empty;
  var rects=span.GetBoundingRectangles();
  if(rects.Length!=1)return Rectangle.Empty;
  var r=Bounds(rects[0]);
  return r.Width>2&&r.Height>=5&&bounds.Contains(r)?r:Rectangle.Empty;
 }
 public static Anchor Get(bool geometry,int start=-1,int count=0,int total=0){
  var a=new Anchor();a.Work=Screen.PrimaryScreen.WorkingArea;a.Frame=a.Work;
  var h=GetForegroundWindow();int pid;Box box;
  uint thread=GetWindowThreadProcessId(h,out pid);
  if(thread==0||!Codex(pid)||!GetWindowRect(h,out box)||IsIconic(h))return a;
  a.Window=h;a.Work=Screen.FromHandle(h).WorkingArea;
  a.Frame=Rectangle.Intersect(a.Work,box.Rect());a.Kind="window";
  a.Dpi=Math.Max(96,GetDpiForWindow(h));
  if(!geometry||GetForegroundWindow()!=h)return a;
  Gui info=new Gui();info.size=Marshal.SizeOf(info);
  if(GetGUIThreadInfo(thread,ref info)){
   var r=NativeCaret(info);
   if(a.ValidCaret(r)){a.Caret=r;a.Kind="caret";if(start<0)return a;}
  }
  try{
   if(GetForegroundWindow()!=h)return a;
   var f=AutomationElement.FocusedElement;
   if(f==null||f.Current.ProcessId!=pid||f.Current.IsPassword||GetForegroundWindow()!=h)return a;
   var type=f.Current.ControlType;
   if(type!=ControlType.Edit&&type!=ControlType.Document&&type!=ControlType.Pane)return a;
   var r=Bounds(f.Current.BoundingRectangle);
   if(!a.Frame.IntersectsWith(r)||r.Height<8||r.Width<55||r.Height>a.Frame.Height*.62)return a;
   if(r.Bottom<a.Frame.Top+a.Frame.Height*.4&&!a.ValidCaret(a.Caret))return a;
   object pattern;
   if(f.TryGetCurrentPattern(TextPattern.Pattern,out pattern)){
    if(start>=0&&type==ControlType.Edit&&(a.Caret.IsEmpty||r.IntersectsWith(a.Caret))){
     var phrase=Locate((TextPattern)pattern,start,count,total,r);
     if(!phrase.IsEmpty&&a.Frame.Contains(phrase)){
      a.Phrase=phrase;a.Kind="phrase";a.Editor=r;return a;
     }
    }
    var ranges=((TextPattern)pattern).GetSelection();
    if(ranges.Length==1){
     var rects=ranges[0].GetBoundingRectangles();
     if(rects.Length>0){
      var hit=Bounds(rects[rects.Length-1]);
      if(a.ValidCaret(hit)&&r.IntersectsWith(hit)){a.Caret=hit;a.Kind="caret";}
     }
    }
   }else if(type!=ControlType.Edit)return a;
   if(a.Caret.IsEmpty||r.IntersectsWith(a.Caret)){
    a.Editor=r;
    if(a.Caret.IsEmpty)a.Kind="editor";
   }
  }catch{}
  return a;
 }
 public bool Current(){
  if(Window==IntPtr.Zero)return true;
  Box b;
  return GetForegroundWindow()==Window&&IsWindowVisible(Window)&&!IsIconic(Window)&&GetWindowRect(Window,out b)&&Frame==Rectangle.Intersect(Work,b.Rect());
 }
 static int Clamp(int x,int lo,int hi){return Math.Max(lo,Math.Min(x,hi));}
 public Point Place(Size card,int gap,out int pointer,out bool above){
  pointer=-1;above=true;
  if(Kind=="screen")return new Point(Work.Right-card.Width-gap,Work.Bottom-card.Height-gap);
  Rectangle limit=Frame;
  if(limit.Width<card.Width||limit.Height<card.Height)limit=Work;
  int mid=Frame.Left+Frame.Width/2;
  var anchor=!Phrase.IsEmpty?Phrase:!Caret.IsEmpty?Caret:!Editor.IsEmpty?Editor:new Rectangle(mid,Frame.Bottom-Math.Min(Frame.Height/3,155*Dpi/96),1,1);
  int target=anchor.Left+anchor.Width/2;
  if(Phrase.IsEmpty&&Caret.IsEmpty&&!Editor.IsEmpty)target=Editor.Left+Math.Min(card.Width/3,Editor.Width/2);
  int x=Clamp(target-card.Width/3,limit.Left,limit.Right-card.Width);
  if(Kind=="window")x=Clamp(mid-card.Width/2,limit.Left,limit.Right-card.Width);
  int top=Editor.IsEmpty?anchor.Top:Math.Min(Editor.Top,anchor.Top);
  int bottom=Editor.IsEmpty?anchor.Bottom:Math.Max(Editor.Bottom,anchor.Bottom);
  int y=top-card.Height-gap;
  if(y<limit.Top){
   if(bottom+gap+card.Height<=limit.Bottom){above=false;y=bottom+gap;}
   else if(anchor.Top-card.Height-gap>=Work.Top)y=anchor.Top-card.Height-gap;
   else{above=false;y=anchor.Bottom+gap;}
  }
  y=Clamp(y,Work.Top,Work.Bottom-card.Height);
  if(Kind!="window")pointer=Clamp(target-x,3*gap,card.Width-3*gap);
  return new Point(x,y);
 }
 public string Description(){
  return Kind+" dpi="+Dpi+" frame="+Frame+" work="+Work+" editor="+Editor+" caret="+Caret;
 }
 public static void Check(){
  var test=new Anchor{Kind="phrase",Work=new Rectangle(0,0,1920,1080),Frame=new Rectangle(0,0,1920,1080),Editor=new Rectangle(460,780,1000,220),Caret=new Rectangle(1080,940,1,22),Phrase=new Rectangle(605,817,90,30)};
  int mark;bool up;
  var box=new Rectangle(test.Place(new Size(645,160),12,out mark,out up),new Size(645,160));
  if(!up||box.X+mark!=650||box.IntersectsWith(test.Editor))throw new Exception("phrase placement");
  foreach(int x in new[]{-1900,-1160,-35})foreach(int y in new[]{12,500,989})foreach(int height in new[]{130,475}){
   var a=new Anchor{Kind="caret",Work=new Rectangle(-1920,0,1920,1040),Frame=new Rectangle(-1920,0,1920,1040),Caret=new Rectangle(x,y,2,25)};
   int point;bool above;var size=new Size(645,height);
   var rect=new Rectangle(a.Place(size,12,out point,out above),size);
   if(!a.Work.Contains(rect)||a.Caret.IntersectsWith(rect)||point<0||point>=size.Width)throw new Exception("placement");
  }
 }
}
