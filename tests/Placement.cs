using System;
using System.Drawing;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Threading;
using System.Windows.Automation;
using System.Windows.Forms;

sealed class Placement : Form {
 [DllImport("user32.dll")] static extern bool SetProcessDpiAwarenessContext(IntPtr value);
 protected override bool ShowWithoutActivation {get{return true;}}
 const BindingFlags member=BindingFlags.NonPublic|BindingFlags.Instance;

 // Use the installed binary in its non-interactive preview mode. Only draw our own controls.
 static void Verify(Assembly app,TextBox box,Rectangle editor,Rectangle hit,string[] card){
  var type=app.GetType("Coach",true);
  var loc=app.GetType("Anchor",true);
  var a=Activator.CreateInstance(loc);
  loc.GetField("Kind").SetValue(a,"phrase");
  loc.GetField("Phrase").SetValue(a,hit);
  loc.GetField("Editor").SetValue(a,editor);
  var work=Screen.FromControl(box).WorkingArea;
  loc.GetField("Frame").SetValue(a,work);
  loc.GetField("Work").SetValue(a,work);
  using(var form=(Form)Activator.CreateInstance(type,member,null,new object[]{true},null)){
   type.GetField("anchor",member).SetValue(form,a);
   type.GetField("card",member).SetValue(form,card);
   type.GetMethod("Render",member).Invoke(form,null);
   var at=(Point)type.GetField("origin",member).GetValue(form);
   int arrow=(int)type.GetField("pointer",member).GetValue(form)+at.X;
   using(var tip=new Bitmap("preview.png")){
    var bounds=new Rectangle(at,tip.Size);
    var field=box.RectangleToScreen(box.ClientRectangle);
    if(bounds.IntersectsWith(field)||!work.Contains(bounds)||arrow<hit.Left||arrow>=hit.Right)
     throw new Exception("tip covers editor, clipped or points outside phrase");
    int row=bounds.Bottom<=field.Top?tip.Height-1:0;
    // Opaque white tail on the phrase axis, transparent just to either side.
    int cx=arrow-at.X;
    int dy=(int)Math.Round(7*(float)type.GetField("scale",member).GetValue(form));
    int cy=row==0?dy:row-dy;
    var tipPixel=tip.GetPixel(cx,cy);
    if(tipPixel.A<220||tipPixel.R<200||tip.GetPixel(cx-2*dy,cy).A>110||tip.GetPixel(cx+2*dy,cy).A>110)
     throw new Exception("missing visible pointer");
    var area=Rectangle.Union(bounds,field);
    area.Inflate(32,24);
    using(var img=new Bitmap(area.Width,area.Height))
    using(var g=Graphics.FromImage(img)){
     g.Clear(Color.FromArgb(245,247,249));
     var panel=field;panel.Offset(-area.X,-area.Y);panel.Inflate(18,13);
     g.FillRectangle(Brushes.White,panel);
     g.DrawRectangle(Pens.LightGray,panel);
     box.DrawToBitmap(img,new Rectangle(field.X-area.X,field.Y-area.Y,field.Width,field.Height));
     g.DrawImageUnscaled(tip,at.X-area.X,at.Y-area.Y);
     img.Save("result.png",System.Drawing.Imaging.ImageFormat.Png);
    }
    Console.WriteLine("pointer={0} card={1} field={2} no overlap",arrow,bounds,field);
   }
  }
 }
 [STAThread] static int Main(string[] args){
  SetProcessDpiAwarenessContext(new IntPtr(-4));
  Application.EnableVisualStyles();
  var app=Assembly.LoadFrom(args[0]);
  var locate=app.GetType("Anchor",true).GetMethod("Locate",BindingFlags.Static|BindingFlags.NonPublic);
  string message=System.Text.Encoding.UTF8.GetString(Convert.FromBase64String(args[1]));
  var card=Array.ConvertAll(new System.Collections.Generic.List<string>(args).GetRange(2,args.Length-2).ToArray(),s=>System.Text.Encoding.UTF8.GetString(Convert.FromBase64String(s)));
  int index=int.Parse(card[7]),len=int.Parse(card[8]),total=int.Parse(card[9]);
  int rc=1;
  using(var w=new Placement{ShowInTaskbar=false,Opacity=0,FormBorderStyle=FormBorderStyle.None,Width=750,Height=60,StartPosition=FormStartPosition.CenterScreen})
  using(var f=new Font("Microsoft YaHei UI",18))
  using(var box=new TextBox{Font=f,Dock=DockStyle.Fill,BorderStyle=BorderStyle.None,Multiline=true,Text=message}){
   w.Controls.Add(box);
   w.Shown+=(sender,args2)=>{
    var handle=box.Handle;
    var bounds=box.RectangleToScreen(box.ClientRectangle);
    var left=box.PointToScreen(box.GetPositionFromCharIndex(index));
    var right=box.PointToScreen(box.GetPositionFromCharIndex(index+len));
    ThreadPool.QueueUserWorkItem(delegate{
     try{
      var editor=AutomationElement.FromHandle(handle);
      var pattern=(TextPattern)editor.GetCurrentPattern(TextPattern.Pattern);
      var hit=(Rectangle)locate.Invoke(null,new object[]{pattern,index,len,total,bounds});
      var find=app.GetType("Anchor",true).GetMethod("FindPhrase",BindingFlags.Static|BindingFlags.NonPublic);
      var visible=(Rectangle)find.Invoke(null,new object[]{pattern,"直接覆盖",bounds});
      var missing=(Rectangle)find.Invoke(null,new object[]{pattern,"编译通过",bounds});
      var clipped=(Rectangle)find.Invoke(null,new object[]{pattern,"直接覆盖",new Rectangle(bounds.Left,bounds.Top,20,20)});
      if(visible!=hit||!missing.IsEmpty||!clipped.IsEmpty)throw new Exception("sent phrase range "+visible+" expected "+hit);
      Console.WriteLine("visible match "+visible+" missing/clipped rejected");
      var wrong=(Rectangle)locate.Invoke(null,new object[]{pattern,index,len,total-1,bounds});
      Console.WriteLine("expected "+left.X+".."+right.X+" actual "+hit+" stale "+wrong);
      if(!hit.IsEmpty&&Math.Abs(hit.Left-left.X)<4&&Math.Abs(hit.Right-right.X)<4&&wrong.IsEmpty){
       w.Invoke((Action)(()=>Verify(app,box,bounds,hit,card)));
       rc=0;
      }
     }catch(Exception ex){Console.WriteLine(ex.GetBaseException().Message);}
     finally{w.BeginInvoke((Action)(()=>w.Close()));}
    });
   };
   Application.Run(w);
  }
  return rc;
 }
}
