using System;
using System.IO;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Windows.Forms;
using System.Runtime.InteropServices;
using System.Collections.Generic;
using System.Linq;
using Windows.UI.Composition;
using System.Numerics;
using System.Windows.Automation;
using System.Text.RegularExpressions;

partial class Desk {
    class Utility : Form {
        public Action<IntPtr,bool> Attention;
        public uint ShellMessage;
        public Action RestoreRequested;
        public bool Passive,NoBitmap,Layer;
        protected override bool ShowWithoutActivation {get{return Passive;}}
        protected override CreateParams CreateParams {
            get {
                var cp=base.CreateParams;
                cp.ExStyle=(cp.ExStyle&~0x40000)|0x80;
                if(Passive)cp.ExStyle|=0x08000000;
                if(NoBitmap)cp.ExStyle|=0x00200000|0x20;
                if(Layer)cp.ExStyle|=0x80000;
                return cp;
            }
        }
        protected override void WndProc(ref Message m){
            if(Attention!=null&&ShellMessage!=0&&m.Msg==ShellMessage){
                int code=m.WParam.ToInt32();
                if(code==0x8006||code==4||code==0x8004)Attention(m.LParam,code==0x8006);
            }
            if(m.Msg==0x312&&m.WParam.ToInt32()==701&&RestoreRequested!=null){RestoreRequested();return;}
            if(Passive&&m.Msg==0x21){m.Result=new IntPtr(3);return;}
            base.WndProc(ref m);
        }
        protected override void OnHandleCreated(EventArgs e){
            base.OnHandleCreated(e);
            int on=1;DwmSetWindowAttribute(Handle,12,ref on,4);
        }
    }
    [ComImport,Guid("29E691FA-4567-4DCA-B319-D0F207EB6807"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface DesktopInterop {void CreateDesktopWindowTarget(IntPtr hwnd,int above,out IntPtr target);}
    [StructLayout(LayoutKind.Sequential)]struct QueueOptions { public int size,thread,apartment; }
    [DllImport("CoreMessaging.dll")]static extern int CreateDispatcherQueueController(QueueOptions options,out IntPtr controller);
    static IntPtr controller;
    static Compositor compositor;
    sealed class Glass : Utility {
        CompositionTarget target;
        ContainerVisual root;
        CompositionBackdropBrush brush;
        public Glass(Rectangle bounds){
            Passive=true;NoBitmap=true;ShowInTaskbar=false;FormBorderStyle=FormBorderStyle.None;
            StartPosition=FormStartPosition.Manual;Bounds=bounds;TopMost=!smoke;
        }
        public void Init(){
            if(controller==IntPtr.Zero)
                Marshal.ThrowExceptionForHR(CreateDispatcherQueueController(new QueueOptions{size=12,thread=2,apartment=2},out controller));
            if(compositor==null)compositor=new Compositor();
            int on=1;Marshal.ThrowExceptionForHR(DwmSetWindowAttribute(Handle,17,ref on,4));
            IntPtr ptr;
            ((DesktopInterop)(object)compositor).CreateDesktopWindowTarget(Handle,1,out ptr);
            try{target=(CompositionTarget)Marshal.GetObjectForIUnknown(ptr);}finally{Marshal.Release(ptr);}
            root=compositor.CreateContainerVisual();target.Root=root;
            brush=compositor.CreateHostBackdropBrush();
        }
        public void Shape(Rectangle[] groups){
            root.Children.RemoveAll();
            // Keep the gaps interactive for apps underneath. The oversized
            // region only limits hit testing, the compositor draws the edge.
            var mask=new Region();mask.MakeEmpty();
            foreach(var r in groups){
                using(var edge=Round(Rectangle.Inflate(r,2,2),r.Height/2+2))mask.Union(edge);
                var v=compositor.CreateSpriteVisual();
                v.Brush=brush;v.Size=new Vector2(r.Width,r.Height);v.Offset=new Vector3(r.X,r.Y,0);
                var geo=compositor.CreateRoundedRectangleGeometry();
                geo.Size=v.Size;geo.CornerRadius=new Vector2(r.Height/2f);
                v.Clip=compositor.CreateGeometricClip(geo);
                root.Children.InsertAtTop(v);
            }
            Region=mask;
        }
        protected override void Dispose(bool disposing){
            if(disposing&&target!=null){target.Root=null;target.Dispose();target=null;}
            if(disposing&&brush!=null){brush.Dispose();brush=null;}
            if(disposing&&root!=null){root.Dispose();root=null;}
            base.Dispose(disposing);
        }
    }
    [DllImport("gdi32.dll")]static extern IntPtr CreateCompatibleDC(IntPtr d);
    [DllImport("gdi32.dll")]static extern IntPtr SelectObject(IntPtr d,IntPtr o);
    [DllImport("gdi32.dll")]static extern bool DeleteObject(IntPtr o);
    [DllImport("gdi32.dll")]static extern bool DeleteDC(IntPtr d);
    [DllImport("user32.dll",SetLastError=true)]static extern bool UpdateLayeredWindow(IntPtr h,IntPtr dest,ref Point pt,ref Size size,IntPtr source,ref Point origin,int key,ref uint blend,int flags);
    static void Present(Form f,Bitmap frame){
        var dc=CreateCompatibleDC(IntPtr.Zero);
        var bmp=frame.GetHbitmap(Color.FromArgb(0));
        var old=SelectObject(dc,bmp);
        try{
            Point pt=f.Location,zero=Point.Empty;Size size=frame.Size;uint blend=0x01ff0000;
            if(!UpdateLayeredWindow(f.Handle,IntPtr.Zero,ref pt,ref size,dc,ref zero,0,ref blend,2))
                throw new System.ComponentModel.Win32Exception();
        }finally{SelectObject(dc,old);DeleteObject(bmp);DeleteDC(dc);}
    }
    sealed class Item : IDisposable {
        public int count;
        public bool flash;
        public bool UpdateCount(int value){
            bool before=flash;
            if(value>count)flash=true;
            if(value<count)flash=false;
            bool changed=value!=count||before!=flash;
            count=value;
            return changed;
        }
        public string app;
        public Rectangle box;
        public string label,mark;
        public Action click;
        public IntPtr hwnd;
        public Image image;
        public float hover;
        public void Dispose(){if(image!=null)image.Dispose();}
    }
    static void Bloom(Graphics g,RectangleF bounds,Color color){
        using(var shape=new GraphicsPath()){
            shape.AddEllipse(bounds);
            using(var glow=new PathGradientBrush(shape)){
                glow.CenterColor=color;
                glow.SurroundColors=new[]{Color.FromArgb(0,color)};
                g.FillEllipse(glow,bounds);
            }
        }
    }
    [DllImport("user32.dll")]static extern bool RegisterShellHookWindow(IntPtr h);
    [DllImport("user32.dll")]static extern bool DeregisterShellHookWindow(IntPtr h);
    [DllImport("user32.dll",CharSet=CharSet.Unicode)]static extern uint RegisterWindowMessage(string name);
    [DllImport("user32.dll",CharSet=CharSet.Unicode)]static extern IntPtr FindWindow(string cls,string title);
    static string AppName(IntPtr h){
        uint pid;GetWindowThreadProcessId(h,out pid);
        try{using(var p=System.Diagnostics.Process.GetProcessById((int)pid))return p.ProcessName;}
        catch(Exception){return "";}
    }
    static int CountHint(string hint){
        var m=Regex.Match(hint??"", @"^\s*([0-9]{1,9})(\+?)\s*(?:(?:new |unread )?(?:messages?|notifications?|items?)|thông báo(?: mới)?|tin nhắn(?: mới)?|条消息|件)?\s*$",RegexOptions.IgnoreCase);
        if(!m.Success)return 0;
        int value=Int32.Parse(m.Groups[1].Value);
        return value==99&&m.Groups[2].Length>0?100:value;
    }
    readonly BadgeReader reader=new BadgeReader();
    sealed class BadgeReader {
    AutomationElement[] known=new AutomationElement[0];
    Dictionary<string,int> ReadBadges(){
        var result=new Dictionary<string,int>(StringComparer.OrdinalIgnoreCase);
        var taskbar=FindWindow("Shell_TrayWnd",null);
        if(taskbar==IntPtr.Zero)return null;
        var root=AutomationElement.FromHandle(taskbar);
        var filter=new PropertyCondition(AutomationElement.ClassNameProperty,"Taskbar.TaskListButtonAutomationPeer");
        {
            var cache=new CacheRequest();
            cache.Add(AutomationElement.NameProperty);cache.Add(AutomationElement.HelpTextProperty);
            cache.Add(AutomationElement.ItemStatusProperty);
            using(cache.Activate()){
                bool reuse=known.Length!=0;
                if(!reuse||IsWindowVisible(taskbar)){
                    var buttons=root.FindAll(TreeScope.Descendants,filter);
                    if(buttons.Count>0){
                        known=buttons.Cast<AutomationElement>().ToArray();
                        reuse=false;
                    }
                }
                foreach(var button in known){
                    AutomationElement.AutomationElementInformation info;
                    try{info=(reuse?button.GetUpdatedCache(cache):button).Cached;}
                    catch(ElementNotAvailableException){continue;}
                    catch(COMException){continue;}
                    var name=Regex.Split(info.Name??"",@"\s+[-–—]\s+")[0].Trim();
                    int count=Math.Max(CountHint(info.HelpText),CountHint(info.ItemStatus));
                    int existing;
                    if(name.Length>0&&(!result.TryGetValue(name,out existing)||count>existing))result[name]=count;
                }
            }
        }
        return result.Count==0?null:result;
    }
    public Dictionary<string,int> TryBadges(){
        lock(this){
            try{return ReadBadges();}
            catch(Exception){return null;}
        }
    }
    }
    static int Unread(string title,string app,Dictionary<string,int> badges){
        int n;
        n=-1;
        if(badges!=null&&!badges.TryGetValue(app,out n)&&!badges.TryGetValue(title,out n))n=-1;
        if(n>0)return n;
        var m=Regex.Match(title,@"^\(([0-9]{1,9}\+?)\)\s+");
        return m.Success?CountHint(m.Groups[1].Value):n;
    }
    static string BadgeText(int count){
        return count>99?"99+":count>0?count.ToString():"";
    }
    static void DrawBadge(Graphics g,Rectangle box,int count,int dpi){
        if(count<=0)return;
        float s=dpi/96f;
        string text=BadgeText(count);
        float h=17*s,w=count>9?(count>99?26:21)*s:h;
        var r=Rectangle.Round(new RectangleF(box.Right-w,box.Top+2*s,w,h));
        using(var path=Round(r,r.Height/2))
        using(var red=new SolidBrush(Rgb(0xe51b31)))
        using(var pen=new Pen(Color.FromArgb(225,Color.White),s)){
            g.FillPath(red,path);g.DrawPath(pen,path);
            using(var font=new Font("Segoe UI",10*s,FontStyle.Bold,GraphicsUnit.Pixel))
            using(var align=new StringFormat{Alignment=StringAlignment.Center,LineAlignment=StringAlignment.Center})
                g.DrawString(text,font,Brushes.White,r,align);
        }
    }
    // A more saturated reflection keeps pastel accents visible on bright backdrops.
    Color Reflection {
        get {
            if(accentIndex==0)return Color.White;
            int floor=Math.Min(accent.R,Math.Min(accent.G,accent.B))*3/4;
            int range=Math.Max(accent.R,Math.Max(accent.G,accent.B))-floor;
            return Color.FromArgb((accent.R-floor)*255/range,(accent.G-floor)*255/range,(accent.B-floor)*255/range);
        }
    }
    void ClearGlass(Graphics g,Rectangle box,bool light,bool live,float scale){
        var r=new Rectangle(box.X,box.Y,box.Width-1,box.Height-1);
        using(var path=Round(r,r.Height/2)){
            var state=g.Save();
            g.SetClip(path,CombineMode.Exclude);
            int depth=(int)(5*scale);
            for(int k=depth;k>0;k--){
                var shadow=Rectangle.Inflate(r,k,k);shadow.Offset(0,(int)(1.6f*scale));
                using(var contour=Round(shadow,shadow.Height/2))
                using(var paint=new SolidBrush(Color.FromArgb((int)((depth-k+1)*14f/depth/scale),0,0,0)))g.FillPath(paint,contour);
            }
            g.Restore(state);
            int alpha=live?(accentIndex>0?21:light?42:40):250;
            using(var fill=new LinearGradientBrush(r,Color.White,Color.Black,90f)){
                fill.InterpolationColors=new ColorBlend{
                    Positions=new[]{0f,.09f,.56f,.94f,1f},
                    Colors=(light?new[]{0xffffff,0xfafafa,0xf4f4f4,0xe1e1e1,0xffffff}:new[]{0x797979,0x121212,0x060606,0x191919,0x525252})
                        .Select(c=>Color.FromArgb(alpha,Rgb(c))).ToArray()};
                g.FillPath(fill,path);
            }
            if(accentIndex>0){
                // Keep the selected hue visible at rest without stacking a heavy gray layer.
                var hue=Reflection;
                using(var tint=new LinearGradientBrush(r,Color.FromArgb(39,hue),Color.FromArgb(60,hue),90f))
                    g.FillPath(tint,path);
            }
            // Keep stationary specular edges independent from pointer motion.
            using(var edge=new LinearGradientBrush(r,Color.White,Color.Transparent,77f)){
                edge.InterpolationColors=new ColorBlend{
                    Positions=new[]{0f,.2f,.5f,.82f,1f},
                    Colors=new[]{Color.White,Color.FromArgb(157,Color.White),Color.FromArgb(40,Color.White),Color.FromArgb(81,Color.White),Color.FromArgb(174,Color.White)}};
                using(var pen=new Pen(edge,scale))g.DrawPath(pen,path);
            }
        }
    }
    void Lens(Graphics g,Rectangle b,bool light,bool active,float hover,float x,float y,float scale){
        var glow=Reflection;
        using(var path=Round(b,b.Height/2)){
            using(var brush=new SolidBrush(Color.FromArgb((active?38:0)+(int)(hover*23),light&&accentIndex==0?Color.Black:glow)))g.FillPath(brush,path);
            if(hover>0){
                float h=b.Height;
                x=Math.Max(b.Left+2,Math.Min(b.Right-2,x));
                y=Math.Max(b.Top+2,Math.Min(b.Bottom-2,y));
                var saved=g.Save();
                g.SetClip(path,CombineMode.Intersect);
                Bloom(g,new RectangleF(x-h*.72f,y-h*.72f,h*1.44f,h*1.44f),Color.FromArgb((int)(hover*104),glow));
                // Only reflect on the nearby rim. Fade through the centre.
                float vertical=(y-b.Top)*2f/h-1f;
                float strength=vertical*vertical;
                float rimY=vertical<0?b.Top+scale:b.Bottom-scale;
                if(strength>.001f)
                    Bloom(g,new RectangleF(x-h*.42f,rimY-2*scale,h*.84f,scale*4),Color.FromArgb((int)(hover*184*strength),glow));
                g.Restore(saved);
            }
            using(var pen=new Pen(Color.FromArgb((active?72:0)+(int)(hover*133),glow),scale))g.DrawPath(pen,path);
        }
    }
    bool CheckGlass(){
        var alert=new Item();
        if(!alert.UpdateCount(3)||!alert.flash)return false;
        alert.flash=false;
        if(alert.UpdateCount(3)||alert.flash||!alert.UpdateCount(2)||alert.flash||alert.count!=2||
           !alert.UpdateCount(4)||!alert.flash||!alert.UpdateCount(0)||alert.flash||alert.count!=0)return false;
        if(BadgeText(0)!=""||BadgeText(1)!="1"||BadgeText(99)!="99"||BadgeText(100)!="99+"||
           BadgeText(CountHint("99+"))!="99+"||BadgeText(Unread("(99+) Chat","App",new Dictionary<string,int>()))!="99+")return false;
        var samples=new HashSet<int>();
        using(var image=new Bitmap(140,72))
        using(var g=Graphics.FromImage(image)){
            var box=new Rectangle(10,10,120,46);
            g.SmoothingMode=SmoothingMode.AntiAlias;
            var button=Rectangle.Inflate(box,-1,-1);
            for(int i=0;i<accents.Length;i++){
                ChooseColor(i,false);
                g.Clear(Color.Black);ClearGlass(g,box,false,true,1);
                Lens(g,button,false,false,1,34,21,1);
                var upper=image.GetPixel(34,21);
                samples.Add(upper.ToArgb());
                g.Clear(Color.Black);ClearGlass(g,box,false,true,1);
                Lens(g,button,false,false,1,34,47,1);
                if(upper.ToArgb()==image.GetPixel(34,21).ToArgb())return false;
            }
            foreach(bool light in new[]{true,false}){
                ChooseColor(7,light);
                foreach(int direction in new[]{-1,0,1}){
                    g.Clear(Color.Transparent);
                    Lens(g,button,light,false,1,70,33+direction*20,1);
                    int topAlpha=image.GetPixel(70,button.Top+1).A;
                    int bottomAlpha=image.GetPixel(70,button.Bottom-2).A;
                    if(direction==0?Math.Abs(topAlpha-bottomAlpha)>10:
                        direction*(bottomAlpha-topAlpha)<60)return false;
                }
                g.Clear(Color.Transparent);ClearGlass(g,box,light,true,1);
                var idle=image.GetPixel(70,32);
                if(idle.R-idle.G<35||idle.G-idle.B<25||idle.A>85)return false;
                {
                    var baseline=new int[image.Width,image.Height];
                    for(int x=0;x<image.Width;x++)for(int y=0;y<image.Height;y++)baseline[x,y]=image.GetPixel(x,y).ToArgb();
                    foreach(int x in new[]{10,129})foreach(int y in new[]{10,55})
                        Lens(g,button,light,false,1,x,y,1);
                    for(int x=0;x<image.Width;x++)for(int y=0;y<image.Height;y++){
                        if(!Rectangle.Inflate(button,2,2).Contains(x,y)&&image.GetPixel(x,y).ToArgb()!=baseline[x,y])return false;
                    }
                }
                Lens(g,button,light,false,1,36,33,1);
                var spot=image.GetPixel(36,33);
                if(spot.R<=spot.G||spot.G<=spot.B)return false;
            }
            foreach(int count in new[]{-1,0,1,2,42,99,100,128}){
                g.Clear(Color.Transparent);
                DrawBadge(g,new Rectangle(20,8,42,46),count,96);
                if(image.GetPixel(40,51).A!=0)return false;
                if((image.GetPixel(56,18).A>0)!=(count>0))return false;
            }
        }
        return samples.Count==accents.Length;
    }
    void Dock(Utility f,bool island,Rectangle area){
        var items=new List<Item>();
        var groups=new List<Rectangle>();
        bool light=bg.GetBrightness()>.5;
        int dpi=Math.Max(96,GetDpiForWindow(f.Handle));
        Func<int,int> px=n=>(int)Math.Round(n*dpi/96.0);
        int slot=px(42),height=px(46),gap=px(12),margin=px(7),pad=px(9);
        int capacity=Math.Max(1,(area.Width-px(340))/slot);
        int x=0;
        Glass glass=new Glass(f.Bounds);
        try{glass.Init();}
        catch(Exception ex){
            glass.Dispose();glass=null;
            if(smoke)throw;
            Event("Desktop · "+ex.GetType().Name);
        }
        var anim=new Timer{Interval=16};
        var wait=new Timer{Interval=420};
        var leave=new Timer{Interval=240};
        Utility peek=null;
        Item hot=null;
        float shine=-1,shineY=pad+height/2,aim=-1,aimY=shineY;
        Dictionary<string,int> snapshot=null;
        var initial=!island&&!smoke?System.Threading.Tasks.Task.Run(()=>reader.TryBadges()):null;
        if(initial!=null&&initial.Wait(550))snapshot=initial.Result;
        Action dismiss=()=>{leave.Stop();if(peek!=null){peek.Dispose();peek=null;}};
        Action invalidate=()=>{
            if(f.IsDisposed)return;
            using(var frame=new Bitmap(f.Width,f.Height,PixelFormat.Format32bppPArgb))
            using(var g=Graphics.FromImage(frame)){
                g.SmoothingMode=SmoothingMode.AntiAlias;
                g.InterpolationMode=InterpolationMode.HighQualityBicubic;
                g.TextRenderingHint=System.Drawing.Text.TextRenderingHint.AntiAliasGridFit;
                foreach(var box in groups){
                    ClearGlass(g,box,light,glass!=null,dpi/96f);
                    if(shine>=0&&box.Contains((int)aim,(int)aimY))
                        Lens(g,Rectangle.Inflate(box,-1,-1),light,false,1,shine,shineY,dpi/96f);
                }
                var focus=smoke?IntPtr.Zero:GetForegroundWindow();
                using(var ink=new SolidBrush(light?Rgb(0x17171a):Color.White))
                using(var format=new StringFormat{Alignment=StringAlignment.Center,LineAlignment=StringAlignment.Center,Trimming=StringTrimming.EllipsisCharacter,FormatFlags=StringFormatFlags.NoWrap}){
                    foreach(var i in items){
                        var b=i.box;
                        bool active=i.hwnd!=IntPtr.Zero&&focus==i.hwnd;
                        if(i.flash){
                            var areaGlow=Rectangle.Inflate(b,-px(1),-px(2));
                            using(var shape=Round(areaGlow,areaGlow.Height/2))
                            using(var fill=new LinearGradientBrush(areaGlow,Color.FromArgb(54,255,126,92),Color.FromArgb(140,235,34,62),90f))
                                g.FillPath(fill,shape);
                        }else if(active){
                            b.Inflate(-px(2),-px(4));
                            using(var shape=Round(b,b.Height/2))
                            using(var fill=new SolidBrush(Color.FromArgb(35,light?Color.Black:Color.White)))g.FillPath(fill,shape);
                        }
                        int cx=b.Left+b.Width/2,cy=b.Top+b.Height/2;
                        if(i.image!=null){
                            int s=px(24)+(int)(i.hover*px(7));
                            g.DrawImage(i.image,cx-s/2,cy-s/2-1,s,s);
                            if(i.count>0)DrawBadge(g,i.box,i.count,dpi);
                            else if(active&&!i.flash)using(var brush=new SolidBrush(accent))g.FillEllipse(brush,cx-px(3),i.box.Bottom-px(6),px(6),px(3));
                        }else{
                            bool icon=i.mark!=null;
                            using(var shadow=new SolidBrush(Color.FromArgb(90,light?Color.White:Color.Black)))
                            using(var font=new Font(icon?"Segoe MDL2 Assets":"Segoe UI",icon?px(17)+i.hover*px(3):px(13),FontStyle.Regular,GraphicsUnit.Pixel))
                            {
                                float d=dpi/96f;
                                for(int j=0;j<5;j++){
                                    RectangleF offset=b;
                                    offset.Offset(j==0?-d:j==1?d:0,j==2?-d:j==3?d:1.5f*d);
                                    g.DrawString(i.mark??i.label,font,shadow,offset,format);
                                }
                                g.DrawString(i.mark??i.label,font,ink,b,format);
                            }
                        }
                    }
                }
                Present(f,frame);
                if(smoke&&standalone&&Environment.GetEnvironmentVariable("DESKTOP_RENDER_TEST")=="1"){
                    frame.Save(Path.Combine(Application.StartupPath,accentIndex==7?"desktop-orange.png":"desktop-test-bar.png"),ImageFormat.Png);
                    if(accentIndex==7)using(var proof=new Bitmap(frame.Width+20,2*(frame.Height+12)))
                    using(var context=Graphics.FromImage(proof)){
                        context.Clear(Color.White);
                        context.FillRectangle(Brushes.Black,0,proof.Height/2,proof.Width,proof.Height/2);
                        context.DrawImageUnscaled(frame,10,6);
                        context.DrawImageUnscaled(frame,10,proof.Height/2+6);
                        proof.Save(Path.Combine(Application.StartupPath,"desktop-glass-check.png"),ImageFormat.Png);
                    }
                    using(var scene=new Bitmap(frame.Width+68,frame.Height+70))
                    using(var canvas=Graphics.FromImage(scene)){
                        canvas.SmoothingMode=SmoothingMode.AntiAlias;
                        canvas.Clear(Rgb(0x21343a));
                        int w=scene.Width;
                        using(var wave=new LinearGradientBrush(new Rectangle(0,0,w,140),Rgb(0xabdae3),Rgb(0x284048),90f))
                            using(var path=new GraphicsPath()){
                                path.AddBezier(0,8,w*.32f,10,w*.45f,140,w,23);
                                path.AddLine(w,23,w,scene.Height);path.AddLine(w,scene.Height,0,scene.Height);
                                canvas.FillPath(wave,path);
                            }
                        Bloom(canvas,new RectangleF(80,15,w*.8f,150),Color.FromArgb(165,178,196,190));
                        canvas.DrawImageUnscaled(frame,34,35);
                        scene.Save(Path.Combine(Application.StartupPath,"desktop-scene.png"),ImageFormat.Png);
                    }
                }
            }
        };
        Action<string> toggle=id=>{if(panels.ContainsKey(id))panels[id].Close();else Open(id);};
        Func<string,string,int,Action,Item> add=(label,mark,width,click)=>{
            var i=new Item{box=new Rectangle(x,pad,width,height),label=label,mark=mark,click=click};
            x+=width;items.Add(i);return i;
        };
        Action<string> button=id=>add(NameOf(id),marks[Array.IndexOf(ids,id)],slot,()=>toggle(id));
        int start=0;
        Action end=()=>{x+=margin;groups.Add(new Rectangle(start,pad,x-start,height));x+=gap;start=x;x+=margin;};
        string previous=null;
        IntPtr previousFocus=smoke?IntPtr.Zero:GetForegroundWindow();
        Item clock=null;
        Action refresh=()=>{
            var windows=island?new List<KeyValuePair<IntPtr,string>>():Windows().Take(capacity).ToList();
            if(!island&&smoke)for(int k=1;k<=5;k++)windows.Add(new KeyValuePair<IntPtr,string>(new IntPtr(k),"Sample "+k));
            // Retain positions when switching changes the Z order.
            var order=items.Select(i=>i.hwnd).ToList();
            windows=windows.OrderBy(pair=>order.Contains(pair.Key)?order.IndexOf(pair.Key):Int32.MaxValue).ToList();
            string key=String.Join(",",windows.Select(pair=>pair.Key.ToString()));
            bool changed=previous!=key;
            if(changed){
                previous=key;hot=null;wait.Stop();dismiss();
                var alerts=items.Where(i=>i.image!=null).ToDictionary(i=>i.hwnd);
                foreach(var i in items)i.Dispose();
                items.Clear();groups.Clear();start=pad;x=start+margin;shine=-1;
                if(island){
                    button("monitor");clock=add("",null,px(210),()=>toggle("home"));
                }else{
                    button("start");button("home");end();
                    foreach(var pair in windows){
                        var h=pair.Key;
                        var i=add(pair.Value,null,slot,()=>ToggleWindow(h));
                        i.hwnd=h;i.image=smoke?SampleIcon(items.Count-2):WindowIcon(h);
                        i.app=smoke?"Sample":AppName(h);
                        Item prior;
                        if(alerts.TryGetValue(h,out prior)&&prior.app==i.app){
                            i.count=prior.count;i.flash=prior.flash;
                        }else if(!smoke)i.UpdateCount(Math.Max(0,Unread(i.label,i.app,snapshot)));
                    }
                    if(windows.Count==0)button("preview");
                    end();button("switch");button("quick");clock=add("",null,px(58),()=>toggle("notifications"));
                }
                add("×","\uE711",px(32),f.Close);end();
                var size=new Size(start-gap+pad,height+pad*2);
                int y=(!island&&!top)?area.Bottom-size.Height:area.Top+(island&&top?height+px(12):0);
                f.Bounds=new Rectangle(smoke?-30000:area.Left+(area.Width-size.Width)/2,smoke?-30000:y,size.Width,size.Height);
                if(glass!=null){glass.Bounds=f.Bounds;glass.Shape(groups.ToArray());}
            }
            foreach(var pair in windows){
                var item=items.First(i=>i.hwnd==pair.Key);
                item.label=pair.Value;
                if(item.flash&&!smoke&&previousFocus!=item.hwnd&&GetForegroundWindow()==item.hwnd){item.flash=false;changed=true;}
            }
            string stamp=island?DateTime.Now.ToString("HH:mm:ss")+"   ·   "+(history.Count==0?"Desktop":history[0].Substring(12)):DateTime.Now.ToString("HH:mm");
            var focus=smoke?IntPtr.Zero:GetForegroundWindow();
            if(!changed&&clock.label==stamp&&focus==previousFocus)return;
            previousFocus=focus;clock.label=stamp;
            invalidate();
        };
        anim.Tick+=(o,e)=>{
            bool more=false;
            if(aim<0||shine<0||Math.Abs(aim-shine)<.6f)shine=aim;
            else{shine+=(aim-shine)*.32f;more=true;}
            if(Math.Abs(aimY-shineY)<.5f)shineY=aimY;
            else{shineY+=(aimY-shineY)*.35f;more=true;}
            foreach(var i in items){
                float goal=i==hot?1:0;
                i.hover+=(goal-i.hover)*.35f;
                if(Math.Abs(goal-i.hover)<.02)i.hover=goal;else more=true;
            }
            invalidate();if(!more)anim.Stop();
        };
        Action<Item> point=i=>{
            if(hot==i)return;
            hot=i;wait.Stop();anim.Start();
            if(i==null){leave.Start();return;}
            dismiss();if(i.hwnd!=IntPtr.Zero)wait.Start();
        };
        leave.Tick+=(o,e)=>{if(peek==null||peek.IsDisposed||!peek.Bounds.Contains(Cursor.Position))dismiss();};
        wait.Tick+=(o,e)=>{
            wait.Stop();var i=hot;if(i==null||smoke)return;
            if(i.hwnd==IntPtr.Zero)return;
            peek=Peek(i,f,area,px);
        };
        Func<Point,Item> hit=pt=>items.FirstOrDefault(i=>i.box.Contains(pt));
        f.MouseMove+=(o,e)=>{
            if(!groups.Any(box=>box.Contains((int)aim,(int)aimY)&&box.Contains(e.Location))){
                shine=e.X;shineY=e.Y;
            }
            aim=e.X;aimY=e.Y;anim.Start();point(hit(e.Location));
        };
        f.MouseLeave+=(o,e)=>{aim=-1;anim.Start();point(null);};
        var afterRead=new Timer{Interval=400};
        Action reread=()=>{afterRead.Stop();afterRead.Start();};
        f.MouseUp+=(o,e)=>{
            wait.Stop();dismiss();
            if(e.Button==MouseButtons.Right&&!island){
                var menu=new ContextMenuStrip{ShowImageMargin=false};
                if(standalone)menu.Items.Add("Desktop Preview",null,(a,b)=>{MainForm.Show();MainForm.WindowState=FormWindowState.Normal;MainForm.Activate();});
                menu.Items.Add("Home Panel",null,(a,b)=>toggle("home"));
                menu.Items.Add(lease!=null?T("Khôi phục thanh Windows","Restore Windows taskbar","恢复 Windows 任务栏","Windows タスクバーを復元")+"    Ctrl+Alt+F10":T("Đóng thanh nổi","Close dock","关闭浮动栏","ドックを閉じる"),null,(a,b)=>f.Close());
                menu.Closed+=(a,b)=>menu.Dispose();
                menu.Show(f,e.Location);return;
            }
            var i=hit(e.Location);
            if(i!=null&&e.Button==MouseButtons.Left){
                if(i.image!=null){
                    bool reading=i.flash&&GetForegroundWindow()==i.hwnd;
                    i.flash=false;invalidate();reread();
                    if(reading)return;
                }
                i.click();
            }
        };
        f.Disposed+=(o,e)=>{
            dismiss();anim.Dispose();wait.Dispose();leave.Dispose();afterRead.Dispose();
            foreach(var i in items)i.Dispose();
            if(glass!=null)glass.Dispose();
        };
        refresh();
        if(smoke&&standalone&&!island&&Environment.GetEnvironmentVariable("DESKTOP_RENDER_TEST")=="1"){
            items[1].hover=1;shine=items[1].box.Left+slot/2;
            items[2].UpdateCount(1);items[3].count=99;items[4].count=100;
            var sample=items[items.Count-2];
            items[1].hover=0;hot=sample;sample.hover=1;aim=shine=sample.box.Left+sample.box.Width/2;
            aimY=shineY=sample.box.Bottom-px(4);
            ChooseColor(7,light);invalidate();ChooseColor(0,light);invalidate();
        }
        if(glass!=null){f.Owner=glass;glass.Show();}
        if(!island&&!smoke){
            f.ShellMessage=RegisterWindowMessage("SHELLHOOK");
            f.Attention=(h,alert)=>{
                var entry=items.FirstOrDefault(i=>i.hwnd==h);
                if(entry!=null&&entry.flash!=alert){entry.flash=alert;invalidate();}
                if(entry!=null)reread();
            };
            if(RegisterShellHookWindow(f.Handle))f.FormClosed+=(o,e)=>DeregisterShellHookWindow(f.Handle);
            bool scanning=false;
            Action scan=()=>{
                if(scanning)return;
                scanning=true;
                System.Threading.ThreadPool.QueueUserWorkItem(delegate{
                    var badges=initial!=null?initial.Result:reader.TryBadges();
                    try{f.BeginInvoke(new Action(()=>{
                        scanning=false;if(f.IsDisposed)return;
                        initial=null;
                        if(badges!=null)snapshot=badges;
                        bool dirty=false;
                        foreach(var entry in items.Where(i=>i.image!=null)){
                            int count=Unread(entry.label,entry.app,badges);
                            if(count>=0)dirty|=entry.UpdateCount(count);
                        }
                        if(dirty)invalidate();
                    }));}catch(InvalidOperationException){}
                });
            };
            afterRead.Tick+=(o,e)=>{afterRead.Stop();scan();};
            Every(f,1800,scan);scan();
        }
        Every(f,island?1000:1200,refresh);
    }
    static void ToggleWindow(IntPtr h){
        if(GetForegroundWindow()==h&&!IsIconic(h))ShowWindowAsync(h,6);else FocusWindow(h);
    }
    [DllImport("user32.dll")]static extern int GetDpiForWindow(IntPtr h);
    [DllImport("dwmapi.dll")]static extern int DwmQueryThumbnailSourceSize(IntPtr thumb,out Size size);
    Utility Peek(Item i,Form dock,Rectangle area,Func<int,int> px){
        var pop=new Utility{Passive=true,TopMost=true,ShowInTaskbar=false,FormBorderStyle=FormBorderStyle.None,
            BackColor=bg,StartPosition=FormStartPosition.Manual,ClientSize=new Size(px(266),px(174))};
        int x=dock.Left+i.box.Left+i.box.Width/2-pop.Width/2;
        pop.Location=new Point(Math.Max(area.Left,Math.Min(area.Right-pop.Width,x)),top?dock.Bottom+6:dock.Top-pop.Height-6);
        var text=TextLine(i.label,pop.Width-14,px(28));text.Left=7;pop.Controls.Add(text);
        EventHandler activate=(o,e)=>{FocusWindow(i.hwnd);pop.Close();};
        text.Click+=activate;pop.Click+=activate;
        pop.Show(dock);Chrome(pop);
        IntPtr thumb;
        if(DwmRegisterThumbnail(pop.Handle,i.hwnd,out thumb)==0){
            var data=new Thumb{flags=13,left=6,top=text.Height,right=pop.Width-6,bottom=pop.Height-6,visible=true,opacity=255};
            Size src;
            if(DwmQueryThumbnailSourceSize(thumb,out src)==0&&src.Width>0&&src.Height>0){
                double scale=Math.Min((data.right-data.left)/(double)src.Width,(data.bottom-data.top)/(double)src.Height);
                int width=(int)(src.Width*scale),height=(int)(src.Height*scale);
                data.left=(pop.Width-width)/2;data.right=data.left+width;
                data.top+=(data.bottom-data.top-height)/2;data.bottom=data.top+height;
            }
            if(DwmUpdateThumbnailProperties(thumb,ref data)!=0)pop.Height=text.Height+4;
            pop.Disposed+=(o,e)=>DwmUnregisterThumbnail(thumb);
        }else pop.Height=text.Height+4;
        return pop;
    }
}
