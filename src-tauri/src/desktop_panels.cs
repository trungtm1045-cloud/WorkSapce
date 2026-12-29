using System;
using System.IO;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Windows.Forms;
using System.Linq;
using System.Text;
using System.Diagnostics;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Windows.Automation;
using System.Net.NetworkInformation;
using System.Threading.Tasks;
using Windows.Devices.Radios;

partial class Desk {
    static Color Mix(Color a,Color b,int percent){
        return Color.FromArgb(a.R+(b.R-a.R)*percent/100,a.G+(b.G-a.G)*percent/100,a.B+(b.B-a.B)*percent/100);
    }
    Color PanelColor{get{return Mix(bg,accent,8);}}
    Color PanelBorder{get{return Mix(bg,accent,42);}}
    Point Anchor(Form owner,int w,int h,int? clickX=null){
        var work=Screen.FromControl(owner).WorkingArea;
        var pt=owner.Bounds.Contains(Cursor.Position)?Cursor.Position:new Point(owner.Left+owner.Width/2,owner.Top);
        var strip=strips.FirstOrDefault(s=>s.view==owner);
        if(strip!=null)pt.X=strip.Center(clickX??pt.X);
        int x=pt.X-w/2,y=owner.Top-h-3;
        if(y<work.Top&&owner.Bottom+h<work.Bottom)y=owner.Bottom+3;
        return new Point(Math.Max(work.Left,Math.Min(work.Right-w,x)),Math.Max(work.Top,Math.Min(work.Bottom-h,y)));
    }
    // A separate topmost blur can cover a normal window or stay above other apps.
    // Standalone settings paint the glass gradient directly in StylePanel.
    static bool CanUseBackdrop(Form f){
        return f.TopMost && f.FormBorderStyle==FormBorderStyle.None;
    }
    const int PanelRadius=12;
    void PanelBackdrop(Form f){
        if(smoke||!CanUseBackdrop(f))return;
        Glass layer=null;
        Action clear=()=>{
            if(layer==null)return;
            if(!f.IsDisposed)f.Owner=null;
            layer.Dispose();layer=null;
        };
        f.VisibleChanged+=(o,e)=>{
            if(!f.Visible){clear();return;}
            if(layer!=null)return;
            try{
                layer=new Glass(f.Bounds);
                layer.Init();layer.Shape(new Rectangle(Point.Empty,f.Size),PanelRadius);
                f.Owner=layer;layer.Show();
                f.Opacity=.81;
            }catch{clear();}
        };
        f.LocationChanged+=(o,e)=>{if(layer!=null)layer.Location=f.Location;};
        f.Disposed+=(o,e)=>clear();
    }
    // Scroll the content, never create a second native scroll bar in the grid.
    sealed class AppGrid:FlowLayoutPanel{
        public int Offset{get{return -Top;}set{Top=-Math.Min(Math.Max(0,value),Math.Max(0,Height-Parent.Height));}}
        public AppGrid(){DoubleBuffered=true;AutoScroll=false;WrapContents=true;}
        protected override void OnMouseWheel(MouseEventArgs e){Offset-=e.Delta*82/120;}
        protected override void OnControlAdded(ControlEventArgs e){
            base.OnControlAdded(e);
            var c=e.Control;
            c.Enter+=(o,a)=>{
                if(c.Top<Offset)Offset=c.Top;
                else if(c.Bottom>Offset+Parent.Height)Offset=c.Bottom-Parent.Height;
            };
        }
    }
    AppGrid GridViewport(Form f,bool pins){
        int top=pins?55:99;
        var viewport=new Panel{BackColor=Color.Transparent,Top=top,Left=13,Width=f.Width-35,Height=f.Height-top-40};
        var p=new AppGrid{Width=viewport.Width,Height=viewport.Height};
        var rail=new Panel{BackColor=Color.Transparent,Width=10,Height=viewport.Height,Top=top,Left=viewport.Right+1,Cursor=Cursors.Hand};
        viewport.Controls.Add(p);f.Controls.Add(viewport);f.Controls.Add(rail);
        Func<int> length=()=>Math.Max(26,rail.Height*viewport.Height/Math.Max(1,p.Height));
        rail.Paint+=(o,e)=>{
            if(p.Height<=viewport.Height)return;
            int len=length(),y=(rail.Height-len)*p.Offset/(p.Height-viewport.Height);
            using(var pen=new Pen(Color.FromArgb(148,Highlight),4){StartCap=LineCap.Round,EndCap=LineCap.Round}){
                e.Graphics.SmoothingMode=SmoothingMode.AntiAlias;
                e.Graphics.DrawLine(pen,4,y+3,4,y+len-3);
            }
        };
        MouseEventHandler seek=(o,e)=>{
            if(e.Button!=MouseButtons.Left||p.Height<=viewport.Height)return;
            int len=length();
            p.Offset=(p.Height-viewport.Height)*(e.Y-len/2)/Math.Max(1,rail.Height-len);
        };
        rail.MouseDown+=seek;rail.MouseMove+=seek;
        p.LocationChanged+=(o,e)=>rail.Invalidate();p.SizeChanged+=(o,e)=>rail.Invalidate();
        f.MouseWheel+=(o,e)=>p.Offset-=e.Delta*82/120;
        f.KeyDown+=(o,e)=>{
            if(e.KeyCode==Keys.PageDown||e.KeyCode==Keys.PageUp){
                p.Offset+=(e.KeyCode==Keys.PageDown?1:-1)*viewport.Height;e.Handled=true;
            }
        };
        return p;
    }
    void StylePanel(Form f,bool backdrop=true){
        if(backdrop)PanelBackdrop(f);
        Action round=()=>{
            if(f.ClientSize.Width<32||f.ClientSize.Height<32)return;
            using(var shape=Round(f.ClientRectangle,PanelRadius))f.Region=new Region(shape);
        };
        if(f.FormBorderStyle==FormBorderStyle.None){round();f.ClientSizeChanged+=(o,e)=>round();}
        f.BackColor=PanelColor;
        f.Padding=new Padding(4);
        f.Paint+=(o,e)=>{
            e.Graphics.SmoothingMode=SmoothingMode.AntiAlias;
            var bounds=new Rectangle(0,0,f.ClientSize.Width-1,f.ClientSize.Height-1);
            using(var border=Round(bounds,PanelRadius))
            using(var sheen=new LinearGradientBrush(bounds,Color.FromArgb(50,accent),Color.FromArgb(0,accent),90f))
            using(var edge=new LinearGradientBrush(bounds,Color.FromArgb(170,Color.White),Color.FromArgb(65,accent),60f))
            using(var pen=new Pen(edge)){
                e.Graphics.FillPath(sheen,border);e.Graphics.DrawPath(pen,border);
            }
        };
    }
    sealed class MenuPaint:ToolStripProfessionalRenderer{
        readonly Desk d;
        public MenuPaint(Desk owner){d=owner;RoundedEdges=false;}
        protected override void OnRenderToolStripBackground(ToolStripRenderEventArgs e){e.Graphics.Clear(d.PanelColor);}
        protected override void OnRenderImageMargin(ToolStripRenderEventArgs e){}
        protected override void OnRenderToolStripBorder(ToolStripRenderEventArgs e){
            e.Graphics.SmoothingMode=SmoothingMode.AntiAlias;
            using(var path=Round(new Rectangle(0,0,e.ToolStrip.Width-1,e.ToolStrip.Height-1),13))
            using(var pen=new Pen(d.PanelBorder))e.Graphics.DrawPath(pen,path);
        }
        protected override void OnRenderMenuItemBackground(ToolStripItemRenderEventArgs e){
            if(!e.Item.Selected)return;
            e.Graphics.SmoothingMode=SmoothingMode.AntiAlias;
            using(var path=Round(new Rectangle(1,1,e.Item.Width-2,e.Item.Height-2),9))
            using(var b=new SolidBrush(Mix(d.PanelColor,d.accent,22)))e.Graphics.FillPath(b,path);
        }
        protected override void OnRenderItemText(ToolStripItemTextRenderEventArgs e){
            var r=new Rectangle(12,0,e.Item.Width-22,e.Item.Height);
            TextRenderer.DrawText(e.Graphics,e.Text,e.TextFont,r,e.Item.Tag as string=="stop"?(d.opt.light?Rgb(0xb83827):Rgb(0xff9b90)):d.fg,TextFormatFlags.VerticalCenter|TextFormatFlags.EndEllipsis|TextFormatFlags.SingleLine|TextFormatFlags.NoPrefix);
        }
        protected override void OnRenderSeparator(ToolStripSeparatorRenderEventArgs e){
            using(var pen=new Pen(d.PanelBorder))e.Graphics.DrawLine(pen,8,3,e.Item.Width-8,3);
        }
    }
    void ShowOptions(ContextMenuStrip menu,Control owner,Point pt,bool above){
        menu.Renderer=new MenuPaint(this);menu.ShowImageMargin=false;menu.ShowCheckMargin=false;
        menu.Padding=new Padding(6);menu.Font=new Font("Segoe UI",10);menu.BackColor=PanelColor;
        foreach(ToolStripItem row in menu.Items){
            row.AutoSize=false;row.Size=new Size(246,row is ToolStripSeparator?7:36);
        }
        menu.SizeChanged+=(o,e)=>{
            if(menu.Width<10||menu.Height<10)return;
            using(var outline=Round(new Rectangle(0,0,menu.Width,menu.Height),13))menu.Region=new Region(outline);
        };
        var size=menu.GetPreferredSize(Size.Empty);
        var at=above?Anchor((Form)owner,size.Width,size.Height):owner.PointToScreen(pt);
        menu.Closed+=(o,e)=>Post(menu.Dispose);
        menu.Show(owner,owner.PointToClient(at));
    }
    // One layered surface, in logical pixels, with a clipped compositor backdrop.
    static void Caption(Graphics g,string text,Rectangle r,float px,Color color,bool strong=false,StringAlignment align=StringAlignment.Near,string face="Segoe UI"){
        using(var font=new Font(face,px,strong?FontStyle.Bold:FontStyle.Regular,GraphicsUnit.Pixel))
        using(var brush=new SolidBrush(color))
        using(var fmt=new StringFormat{Alignment=align,LineAlignment=StringAlignment.Center,FormatFlags=StringFormatFlags.NoWrap,Trimming=StringTrimming.EllipsisCharacter})
            g.DrawString(text,font,brush,r,fmt);
    }
    Color Highlight{get{return opt.light?Mix(accent,fg,50):accent;}}
    Utility trayOptions;
    void CloseTrayOptions(){
        var child=trayOptions;trayOptions=null;
        if(child!=null&&!child.IsDisposed)child.Close();
    }
    void Flyout(Form owner,string id,int w,int h,Action<Graphics,Point> draw,Action<Point> click,Action tick,int interval,int? clickX=null,Action<Action> bind=null,Action<int,int,bool> slide=null,Func<bool> canSlide=null,Rectangle? beside=null){
        bool child=beside.HasValue;
        if(child)CloseTrayOptions();
        else{
            if(popup!=null&&popupId==id){ClosePopup();return;}
            ClosePopup();popupId=id;
        }
        var area=Screen.FromControl(owner).WorkingArea;
        float scale=Math.Min(Math.Max(96,GetDpiForWindow(owner.Handle))/96f,Math.Min((area.Width-8f)/w,(area.Height-16f)/h));
        int width=(int)Math.Ceiling(w*scale),height=(int)Math.Ceiling(h*scale);
        var at=smoke?new Point(-30000,-30000):Anchor(owner,width,height,clickX);
        if(child&&!smoke){
            var b=beside.Value;
            int side=b.Right+6+width<=area.Right?b.Right+6:b.Left-6-width;
            at=new Point(Math.Max(area.Left,Math.Min(side,area.Right-width)),
                Math.Max(area.Top,Math.Min(b.Top,area.Bottom-height)));
        }
        var f=new Utility{Layer=true,Passive=smoke,ShowInTaskbar=false,TopMost=!smoke,FormBorderStyle=FormBorderStyle.None,StartPosition=FormStartPosition.Manual,Bounds=new Rectangle(at,new Size(width,height)),KeyPreview=true};
        if(child)trayOptions=f;else popup=f;
        var glass=new Glass(f.Bounds);
        try{
            glass.Init();glass.Shape(new Rectangle(2,2,width-4,height-4),(int)Math.Round((PanelRadius-1)*scale));
            f.Owner=glass;glass.Show();
        }catch{glass.Dispose();glass=null;if(smoke)throw;}
        var buffer=new FrameBuffer();f.Disposed+=(o,e)=>buffer.Dispose();
        var hover=new Point(-1,-1);
        Action paint=()=>{
            if(f.IsDisposed)return;
            using(var g=buffer.Begin(width,height)){
                g.ScaleTransform(scale,scale);
                g.SmoothingMode=SmoothingMode.AntiAlias;
                g.TextRenderingHint=System.Drawing.Text.TextRenderingHint.AntiAliasGridFit;
                var rect=new Rectangle(1,1,w-2,h-2);
                int opacity=glass==null?247:opt.light?209:189;
                Surface(g,rect,PanelRadius,Color.FromArgb(opacity,Mix(bg,accent,22)),Color.FromArgb(opacity+7,Mix(bg,accent,5)));
                using(var rim=Round(rect,PanelRadius))
                using(var shine=new LinearGradientBrush(rect,Color.FromArgb(178,Color.White),Color.FromArgb(75,accent),65f))
                using(var edge=new Pen(shine,1.25f))g.DrawPath(edge,rim);
                draw(g,hover);buffer.Show(f,g);
            }
        };
        f.FormClosed+=(o,e)=>{
            if(f==trayOptions)trayOptions=null;
            if(f==popup){popup=null;CloseTrayOptions();}
            if(glass!=null)glass.Dispose();
        };
        f.Deactivate+=(o,e)=>Post(()=>{
            if(f==trayOptions&&Form.ActiveForm!=f){
                if(Form.ActiveForm==owner)CloseTrayOptions();else ClosePopup();
            }else if(f==popup&&Form.ActiveForm!=f&&trayOptions==null)ClosePopup();
        });
        f.KeyDown+=(o,e)=>{
            if(e.KeyCode!=Keys.Escape)return;
            if(child){CloseTrayOptions();if(!owner.IsDisposed)owner.Activate();}else ClosePopup();
        };
        if(click!=null){
            bool pending=false;
            f.MouseMove+=(o,e)=>{
                var next=new Point((int)(e.X/scale),(int)(e.Y/scale));
                if(next==hover)return;
                hover=next;
                if(!pending){pending=true;f.BeginInvoke((Action)(()=>{pending=false;paint();}));}
            };
            f.MouseLeave+=(o,e)=>{hover=new Point(-1,-1);paint();};
            int track=-1;
            f.MouseDown+=(o,e)=>{
                if(slide==null||(canSlide!=null&&!canSlide())||e.Button!=MouseButtons.Left)return;
                int x=(int)(e.X/scale),y=(int)(e.Y/scale);
                if(x>=44&&x<=290)track=Math.Abs(y-204)<18?0:Math.Abs(y-248)<18?1:-1;
                if(track>=0)f.Capture=true;
            };
            f.MouseMove+=(o,e)=>{
                if(track>=0&&e.Button==MouseButtons.Left)slide(track,Math.Max(0,Math.Min(100,((int)(e.X/scale)-56)*100/224)),false);
            };
            f.MouseClick+=(o,e)=>{if(e.Button==MouseButtons.Left&&track<0){click(new Point((int)(e.X/scale),(int)(e.Y/scale)));paint();}};
            f.MouseUp+=(o,e)=>{
                if(track<0)return;
                int row=track;track=-1;f.Capture=false;
                slide(row,Math.Max(0,Math.Min(100,((int)(e.X/scale)-56)*100/224)),true);paint();
            };
        }
        if(bind!=null)bind(paint);f.Show();paint();if(!smoke)f.Activate();
        if(interval>0)Every(f,interval,()=>{tick();paint();});
    }
    [ComImport,Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface AudioDevices{
        void EnumAudioEndpoints(int flow,int mask,out AudioCollection value);
        void GetDefaultAudioEndpoint(int flow,int role,out AudioDevice device);
        void GetDevice([MarshalAs(UnmanagedType.LPWStr)]string id,out AudioDevice device);
    }
    [ComImport,Guid("D666063F-1587-4E43-81F1-B948E807363F"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface AudioDevice{
        void Activate(ref Guid id,int context,IntPtr args,[MarshalAs(UnmanagedType.IUnknown)]out object result);
        void OpenPropertyStore(uint mode,out WindowProperties properties);
        void GetId([MarshalAs(UnmanagedType.LPWStr)]out string id);
        void GetState(out uint state);
    }
    [ComImport,Guid("5CDF2C82-841E-4546-9722-0CF74078229A"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface AudioLevel{
        void Register(IntPtr callback);void Unregister(IntPtr callback);void Channels(out uint count);
        void SetDb(float db,IntPtr ctx);void Set(float value,IntPtr ctx);void GetDb(out float db);void Get(out float value);
        void SetChannel(uint index,float db,IntPtr ctx);void SetScalar(uint index,float value,IntPtr ctx);
        void GetChannel(uint index,out float db);void GetScalar(uint index,out float value);
        void Mute(int muted,IntPtr ctx);void Muted(out int muted);
    }
    static int Sound(int set=-1){
        if(smoke)return 40;
        AudioDevices devices=null;AudioDevice device=null;object result=null;
        try{
            devices=AudioEnumerator();
            devices.GetDefaultAudioEndpoint(0,1,out device);
            var id=typeof(AudioLevel).GUID;device.Activate(ref id,23,IntPtr.Zero,out result);
            var level=(AudioLevel)result;int muted;level.Muted(out muted);
            if(set==-2)level.Mute(1-muted,IntPtr.Zero);
            if(set>=0){level.Set(set/100f,IntPtr.Zero);if(set>0&&muted!=0)level.Mute(0,IntPtr.Zero);}
            float v;level.Get(out v);level.Muted(out muted);return muted!=0?0:(int)Math.Round(v*100);
        }catch(Exception){return -1;}
        finally{foreach(var com in new object[]{result,device,devices})if(com!=null)Marshal.ReleaseComObject(com);}
    }
    [ComImport,Guid("77AA99A0-1BD6-484F-8BC7-2C654C9A9B6F"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface MixManager{
        void Session();void Simple();void GetSessionEnumerator(out MixList list);
    }
    [ComImport,Guid("E2F5BB11-0570-40CA-ACDD-3AA01277DEE8"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface MixList{
        void Count(out int count);
        void Item(int index,[MarshalAs(UnmanagedType.IUnknown)]out object value);
    }
    [ComImport,Guid("bfb7ff88-7239-4fc9-8fa2-07c950be9c6d"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface MixSession{
        void State(out int state);void Name();void SetName();void Icon();void SetIcon();void Group();void SetGroup();void Register();void Unregister();void Id();
        void Instance([MarshalAs(UnmanagedType.LPWStr)]out string id);void ProcessId(out uint pid);
    }
    [ComImport,Guid("87CE5498-68D6-44E5-9215-6DA47EF883D8"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface MixVolume{
        void Set(float value,IntPtr ctx);void Get(out float value);void Mute(int value,IntPtr ctx);void Muted(out int value);
    }
    sealed class MixRow{public string id,name;public int level;public bool muted;}
    static List<MixRow> Sessions(string target=null,int change=-1){
        var rows=new List<MixRow>();
        AudioDevices devices=null;AudioDevice device=null;object manager=null;MixList sessions=null;
        try{
            devices=AudioEnumerator();devices.GetDefaultAudioEndpoint(0,1,out device);
            var iid=typeof(MixManager).GUID;device.Activate(ref iid,23,IntPtr.Zero,out manager);
            ((MixManager)manager).GetSessionEnumerator(out sessions);
            int count;sessions.Count(out count);
            for(int i=0;i<count;i++){
                object item=null;
                try{
                    sessions.Item(i,out item);
                    var control=(MixSession)item;var gain=(MixVolume)item;
                    int state;control.State(out state);if(state==2)continue;
                    string id;control.Instance(out id);
                    if(String.IsNullOrEmpty(id)||(target!=null&&target!=id))continue;
                    uint pid;control.ProcessId(out pid);string name="Windows";
                    if(pid!=0)using(var process=System.Diagnostics.Process.GetProcessById((int)pid))name=process.ProcessName;
                    int muted;gain.Muted(out muted);
                    if(target!=null){
                        if(change==-2)gain.Mute(1-muted,IntPtr.Zero);
                        else if(change>=0&&change<=100){gain.Set(change/100f,IntPtr.Zero);if(change>0&&muted!=0)gain.Mute(0,IntPtr.Zero);}
                        gain.Muted(out muted);
                    }
                    float level;gain.Get(out level);
                    rows.Add(new MixRow{id=id,name=name,level=(int)Math.Round(level*100),muted=muted!=0});
                }catch(Exception){continue;}
                finally{if(item!=null)Marshal.ReleaseComObject(item);}
            }
        }finally{
            foreach(var obj in new object[]{sessions,manager,device,devices})if(obj!=null)Marshal.ReleaseComObject(obj);
        }
        return rows;
    }
    void Mixer(Form owner){
        ClosePopup();
        var tracks=new List<MixRow>();int first=0,drag=-1;bool loading=true;
        Action paint=null;
        Action<int> scroll=step=>{first=Math.Max(0,Math.Min(tracks.Count-5,first+step));paint();};
        Flyout(owner,"mixer",334,320,(g,mouse)=>{
            Caption(g,"‹   "+T("Bộ trộn âm lượng","Volume mixer","音量合成器","音量ミキサー"),new Rectangle(18,7,235,32),14,fg,true);
            Caption(g,"Windows ↗",new Rectangle(246,7,84,32),12,Highlight);
            if(tracks.Count==0)Caption(g,loading?"…":T("Chưa có phiên âm thanh","No audio sessions","没有音频会话","オーディオなし"),new Rectangle(20,88,294,32),13,fg,false,StringAlignment.Center);
            for(int i=0;i<5&&first+i<tracks.Count;i++){
                var t=tracks[first+i];int y=46+i*49;
                Caption(g,t.name,new Rectangle(51,y,210,20),12,fg);
                Caption(g,t.muted?"\uE74F":"\uE767",new Rectangle(10,y,39,43),17,Highlight,false,StringAlignment.Center,"Segoe MDL2 Assets");
                Caption(g,t.level+"%",new Rectangle(261,y,51,20),12,fg,false,StringAlignment.Far);
                Meter(g,55,y+31,250,t.level,false);
                using(var brush=new SolidBrush(t.muted?Color.Gray:fg))g.FillEllipse(brush,50+250*t.level/100,y+26,10,10);
            }
            if(tracks.Count>5)Caption(g,"‹     "+(first+1)+" – "+Math.Min(first+5,tracks.Count)+" / "+tracks.Count+"     ›",new Rectangle(65,285,204,30),13,Highlight,true,StringAlignment.Center);
        },pt=>{
            if(pt.Y<42){if(pt.X>240)SystemPage("apps-volume");else{ClosePopup();StatusPanel(owner,11);}}
            else if(pt.Y>=290)scroll(pt.X<167?-5:5);
        },null,0,null,p=>paint=p);
        var page=popup;if(page==null)return;
        Func<bool> active=()=>popup==page&&!page.IsDisposed;
        Action<int,int> apply=async (index,value)=>{
            var track=tracks[index];loading=true;
            try{
                var result=await Task.Run(()=>Sessions(track.id,value));
                if(!active())return;
                if(result.Count==1)tracks[index]=result[0];else tracks.RemoveAt(index);
            }catch(Exception){if(active())tracks.RemoveAt(index);}
            finally{loading=false;if(active())scroll(0);}
        };
        Action<int> move=x=>{
            if(drag<0)return;
            tracks[drag].level=Math.Max(0,Math.Min(100,(x*334/page.Width-55)*100/250));paint();
        };
        page.MouseWheel+=(o,e)=>{if(drag<0)scroll(-Math.Sign(e.Delta));};
        page.MouseDown+=(o,e)=>{
            if(loading||e.Button!=MouseButtons.Left)return;
            int y=e.Y*320/page.Height,x=e.X*334/page.Width;
            int index=first+(y-46)/49;
            if(y<46||y>=290||index>=tracks.Count)return;
            if(x<47)apply(index,-2);
            else if((y-46)%49>=18){drag=index;page.Capture=true;move(e.X);}
        };
        page.MouseMove+=(o,e)=>{if(e.Button==MouseButtons.Left)move(e.X);};
        page.MouseUp+=(o,e)=>{
            if(drag<0)return;
            int index=drag;drag=-1;page.Capture=false;apply(index,tracks[index].level);
        };
        if(smoke){
            loading=false;
            for(int n=1;n<=6;n++)tracks.Add(new MixRow{name="App "+n,level=n*15,muted=n==4});
            paint();scroll(1);scroll(-1);return;
        }
        Task.Run(()=>Sessions()).ContinueWith(task=>Post(()=>{
            if(active()){if(task.Status==TaskStatus.RanToCompletion)tracks=task.Result;loading=false;paint();}
            if(task.IsFaulted)task.Exception.Handle(err=>true);
        }));
    }
    void SystemPage(string page){
        if(smoke)return;
        ClosePopup();
        try{Process.Start(new ProcessStartInfo("ms-settings:"+page){UseShellExecute=true});}
        catch(Exception){System.Media.SystemSounds.Beep.Play();}
    }
    [DllImport("user32.dll")]static extern int SetDisplayConfig(uint paths,IntPtr path,uint modes,IntPtr mode,uint flags);
    [DllImport("powrprof.dll")]static extern uint PowerSetActiveOverlayScheme(ref Guid scheme);
    static void ShellChord(params byte[] keys){
        if(smoke)return;
        foreach(var k in keys)keybd_event(k,0,0,UIntPtr.Zero);
        for(int n=keys.Length-1;n>=0;n--)keybd_event(keys[n],0,2,UIntPtr.Zero);
    }
    static string HotspotInfo(){
        try{
            var profile=global::Windows.Networking.Connectivity.NetworkInformation.GetInternetConnectionProfile();
            if(profile==null)return null;
            var manager=global::Windows.Networking.NetworkOperators.NetworkOperatorTetheringManager.CreateFromConnectionProfile(profile);
            var state=manager.TetheringOperationalState;
            if(state==global::Windows.Networking.NetworkOperators.TetheringOperationalState.Off)return "off";
            if(state==global::Windows.Networking.NetworkOperators.TetheringOperationalState.On)
                return manager.ClientCount+" / "+manager.MaxClientCount;
        }catch(Exception){}
        return null;
    }
    async void SwitchHotspot(Action<string> finish){
        string status=null;
        try{
            var profile=global::Windows.Networking.Connectivity.NetworkInformation.GetInternetConnectionProfile();
            if(profile!=null){
                var manager=global::Windows.Networking.NetworkOperators.NetworkOperatorTetheringManager.CreateFromConnectionProfile(profile);
                bool on=manager.TetheringOperationalState==global::Windows.Networking.NetworkOperators.TetheringOperationalState.On;
                var result=on?await manager.StopTetheringAsync():await manager.StartTetheringAsync();
                if(result.Status==global::Windows.Networking.NetworkOperators.TetheringOperationStatus.Success)
                    status=on?T("Đã tắt","Off","已关闭","オフ"):T("Đã bật","On","已开启","オン");
            }
        }catch(Exception){}
        finish(status);
    }
    [DllImport("wlanapi.dll")]static extern uint WlanOpenHandle(uint ver,IntPtr reserved,out uint actual,out IntPtr client);
    [DllImport("wlanapi.dll")]static extern uint WlanCloseHandle(IntPtr client,IntPtr reserved);
    [DllImport("wlanapi.dll")]static extern uint WlanEnumInterfaces(IntPtr client,IntPtr reserved,out IntPtr data);
    [DllImport("wlanapi.dll")]static extern uint WlanGetAvailableNetworkList(IntPtr client,ref Guid adapter,uint flags,IntPtr reserved,out IntPtr data);
    [DllImport("wlanapi.dll")]static extern void WlanFreeMemory(IntPtr data);
    [DllImport("wlanapi.dll")]static extern uint WlanConnect(IntPtr client,ref Guid adapter,ref JoinOptions options,IntPtr reserved);
    [StructLayout(LayoutKind.Sequential,CharSet=CharSet.Unicode)]
    struct JoinOptions{
        public uint mode;
        public string profile;
        public IntPtr ssid,bssids;
        public uint type,flags;
    }

    sealed class QuickRow{
        public string title,subtitle,glyph;
        public bool selected;
        public Action click;
    }
    [DllImport("powrprof.dll")]static extern uint PowerGetActualOverlayScheme(out Guid scheme);
    static bool IsPowerMode(string id){
        try{Guid actual;return PowerGetActualOverlayScheme(out actual)==0&&actual==new Guid(id);}
        catch(EntryPointNotFoundException){return false;}
    }
    void JoinWifi(Form owner,KnownNetwork network){
        ClosePopup();
        bool password=network.needsPassword;
        var f=Popup("wifi-login",owner,354,210);
        if(f==null)return;
        var title=TextLine(network.profile,306,32);title.Location=new Point(20,12);title.ForeColor=Highlight;
        var info=TextLine(password?network.security+"  ·  "+T("Mật khẩu Wi-Fi","Wi-Fi password","Wi-Fi 密码","Wi-Fi パスワード"):
            T("Mạng mở · Không mã hóa","Open network · Unencrypted","开放网络 · 未加密","オープンネットワーク · 暗号化なし"),309,32);
        info.Location=new Point(20,48);
        var key=new TextBox{UseSystemPasswordChar=true,MaxLength=network.security=="WPA3"?63:64,BorderStyle=BorderStyle.None,BackColor=tile,ForeColor=fg,
            Location=new Point(31,95),Width=286,Visible=password};
        f.Paint+=(o,e)=>{if(password)Surface(e.Graphics,new Rectangle(20,85,310,39),12,tile,tile);};
        var back=Btn(T("Quay lại","Back","返回","戻る"),()=>{f.Close();if(!owner.IsDisposed)StatusPanel(owner,0);},125);
        back.Location=new Point(20,151);
        var submit=Btn(T("Kết nối","Connect","连接","接続"),()=>{},173);
        submit.Location=new Point(157,151);
        submit.Click+=async (o,e)=>{
            if(!submit.Enabled||smoke)return;
            string secret=password?key.Text:null;
            if(password&&!network.Accepts(secret)){
                info.Text=network.security=="WPA3"?T("Cần 8–63 ký tự ASCII","Use 8–63 ASCII characters","8–63 个 ASCII 字符","ASCII 8～63文字"):
                    T("Cần 8–63 ký tự ASCII hoặc 64 số hex","Use 8–63 ASCII or 64 hex digits","8–63 个 ASCII 或 64 个十六进制字符","ASCII 8～63文字または16進数64桁");return;
            }
            key.Clear();key.Enabled=submit.Enabled=false;
            info.Text=T("Đang kết nối…","Connecting…","正在连接…","接続中…");
            bool accepted=false;
            try{accepted=await Task.Run(()=>network.Apply(secret));}catch(Exception){}
            finally{secret=null;}
            if(f.IsDisposed||f!=popup)return;
            // WlanConnect only queues the attempt. Recheck the selected SSID and adapter.
            if(accepted)for(int i=0;i<10;i++){
                await Task.Delay(900);
                if(f.IsDisposed||f!=popup||owner.IsDisposed)return;
                bool joined=false;
                try{joined=await Task.Run(()=>network.Joined());}catch(Exception){break;}
                if(f.IsDisposed||f!=popup||owner.IsDisposed)return;
                if(joined){f.Close();StatusPanel(owner,0);return;}
            }
            if(f.IsDisposed||f!=popup)return;
            key.Enabled=submit.Enabled=true;
            info.Text=accepted?T("Chưa kết nối · Kiểm tra mạng và mật khẩu","Not connected · Check network and password","尚未连接，请检查网络和密码","ネットワークとパスワードを確認してください"):T("Windows từ chối kết nối","Windows rejected the request","Windows 拒绝连接","接続が拒否されました");
        };
        f.Controls.AddRange(new Control[]{title,info,key,back,submit});
        f.AcceptButton=submit;f.FormClosing+=(o,e)=>key.Clear();
        Reveal(f);if(password)key.Focus();else back.Focus();
    }
    [DllImport("user32.dll",EntryPoint="SystemParametersInfoW")]
    static extern bool KeyOptions(uint action,uint size,[In,Out] uint[] data,uint flags);
    static bool? KeyState(uint query,bool toggle){
        if(smoke)return false;
        var state=new uint[query==0x32?6:2];
        state[0]=(uint)state.Length*4;
        if(!KeyOptions(query,state[0],state,0)||(state[1]&2)==0)return null;
        if(toggle){
            state[1]^=1;
            if(!KeyOptions(query+1,state[0],state,3)||!KeyOptions(query,state[0],state,0))return null;
        }
        return (state[1]&1)!=0;
    }
    [StructLayout(LayoutKind.Sequential)]
    struct ContrastOptions {public uint size,flags;public IntPtr scheme;}
    [DllImport("user32.dll",EntryPoint="SystemParametersInfoW")]
    static extern bool ContrastApi(uint action,uint size,ref ContrastOptions data,uint flags);
    static bool? ContrastState(bool toggle){
        if(smoke)return false;
        var value=new ContrastOptions{size=(uint)Marshal.SizeOf(typeof(ContrastOptions))};
        if(!ContrastApi(0x42,value.size,ref value,0)||(value.flags&2)==0)return null;
        if(toggle){
            value.flags^=1;
            value.scheme=IntPtr.Zero;
            if(!ContrastApi(0x43,value.size,ref value,3)||!ContrastApi(0x42,value.size,ref value,0))return null;
        }
        return (value.flags&1)!=0;
    }
    void StatusPanel(Form owner,int initialPage=-1){
        Radio[] radios=new Radio[2];
        bool changing=false,loading=false,sliding=false;
        int volume=Sound(),brightness=smoke?64:-1;
        Action repaint=null;Utility panel=null;Action<int> show=null;
        int page=0,detail=-1,offset=0,version=0;
        const int visible=5;
        var names=new[]{"Wi-Fi","Bluetooth",T("Máy bay","Airplane","飞行模式","機内モード"),T("Trợ năng","Accessibility","辅助功能","簡単操作"),T("Chế độ nguồn","Power mode","电源模式","電源モード"),T("Phụ đề","Captions","字幕","字幕"),
            T("Ánh sáng đêm","Night light","夜间模式","夜間モード"),T("Phát Wi-Fi","Hotspot","移动热点","テザリング"),T("Chia sẻ gần","Nearby sharing","附近共享","近距離共有"),T("Truyền màn hình","Cast","投放","キャスト"),T("Trình chiếu","Project","投影","投影"),
            T("Đầu ra âm thanh","Audio output","音频输出","音声出力"),T("Nguồn và pin","Power & battery","电源和电池","電源とバッテリー"),T("Độ sáng","Brightness","亮度","明るさ"),T("Thêm thiết bị","Add device","添加设备","デバイス追加")};
        var pages=new[]{"network-wifi","bluetooth","network-airplanemode","easeofaccess","powersleep","easeofaccess-closedcaptioning","nightlight","network-mobilehotspot","crossdevice","display","display","sound","powersleep","display","bluetooth"};
        var symbols=new[]{"\uE701","\uE702","\uE709","\uE776","\uE945","\uE7F0","\uE708","\uE88A","\uE72D","\uE9CE","\uEBC6","\uE767","\uE83F","\uE706","\uE710"};
        Func<int,Rectangle> box=i=>new Rectangle(16+i%3*116,45+i%6/3*68,106,41);
        var choices=new List<QuickRow>();
        Action<string,Action> option=(title,action)=>choices.Add(new QuickRow{title=title,click=action});
        string resultText=null,summary="";
        string failed=T("Không hỗ trợ hoặc thiếu quyền","Unavailable or permission denied","不支持或权限不足","非対応または権限不足");
        string applied=T("Đã áp dụng","Applied","已应用","適用済み");
        string requested=T("Đã gửi yêu cầu · Kiểm tra lại trạng thái","Request sent · Refresh to verify","已发送请求，请刷新确认","要求を送信しました。更新して確認してください");
        string connected=T("Đã kết nối","Connected","已连接","接続済み");
        string disconnect=T("Ngắt kết nối","Disconnect","断开连接","切断");
        string connect=T("Kết nối","Connect","连接","接続");
        string saved=T("Đã lưu","Saved","已保存","保存済み");
        string busy=T("Đang xử lý…","Working…","处理中…","処理中…");
        string onText=T("Đang bật","On","已开启","オン"),offText=T("Đã tắt","Off","已关闭","オフ");
        string system=T("Mở cài đặt Windows","Open Windows Settings","打开 Windows 设置","Windows 設定を開く");
        Func<int,bool> devicePage=i=>i==0||i==1||i==9||i==11||i==14;
        Func<int,bool> valid=ticket=>panel!=null&&panel==popup&&!panel.IsDisposed&&ticket==version;
        Action<int> toggle=index=>{
            if(changing||smoke)return;
            if(radios[index]==null){resultText=failed;return;}
            changing=true;
            int ticket=version;
            ToggleRadio(radios[index],ok=>{
                changing=false;
                if(!valid(ticket))return;
                if(ok&&(detail==index||detail==2))show(detail);
                else resultText=ok?names[index]+"   ·   "+(radios[index].State==RadioState.On?onText:offText):failed;
                repaint();
            });
        };
        Action<Func<Task<bool>>,bool> run=async (operation,requestOnly)=>{
            if(smoke||changing||loading)return;
            int ticket=version;
            changing=true;resultText=busy;
            bool ok=false;
            try{ok=await operation();}catch(Exception){}
            if(!valid(ticket)){changing=false;return;}
            resultText=ok?(requestOnly?requested:applied):failed;
            repaint();
            if(ok){
                await Task.Delay(requestOnly?1800:380);
                if(valid(ticket)){volume=Sound();show(detail==14?1:detail);}
            }
            changing=false;
            if(panel==popup&&!panel.IsDisposed)repaint();
        };
        Action<int> loadDevices=async index=>{
            int ticket=version;loading=true;
            try{
                if(index==0){
                    Action<List<KnownNetwork>,bool> displayNetworks=(networks,scanning)=>{
                    choices.Clear();offset=0;
                    int count=networks.Count(n=>n.available||n.connected);
                    summary=saved+" "+networks.Count(n=>n.saved)+"    ·    "+T("Trong vùng","In range","可用","範囲内")+" "+count;
                    var scan=networks as KnownNetwork.Networks;
                    if(scanning)summary=T("Đang quét…","Scanning…","正在扫描…","スキャン中…")+"   ·   "+count;
                    else if(scan!=null&&!scan.refreshed)summary=T("Danh sách Windows","Windows list","Windows 列表","Windows 一覧")+"   ·   "+count;
                    var offline=networks.Where(n=>n.saved&&!n.available&&!n.connected).ToArray();
                    foreach(var wifi in networks.Where(n=>n.connected||n.available||!n.saved)){
                        var item=wifi;bool live=item.connected;
                        string state=live?connected+"   ·   "+disconnect:item.available?connect:T("Ngoài vùng hoặc chưa khả dụng","Out of range or unavailable","不在范围内或不可用","圏外または利用不可");
                        var row=new QuickRow{title=item.profile,glyph=symbols[0],selected=live,
                            subtitle=(item.quality>=0?item.quality+"%   ·   ":"")+state};
                        if(live)row.click=()=>run(()=>Task.Run(()=>item.Apply()),true);
                        else if(item.saved&&item.available){
                            row.subtitle=item.quality+"%   ·   "+saved+"   ·   "+connect;
                            row.click=()=>{
                                version++;choices.Clear();offset=0;summary=item.profile;
                                option(connect+"   ·   "+saved,()=>run(()=>Task.Run(()=>item.Apply()),true));
                                if(item.needsPassword)option(T("Nhập mật khẩu khác · Lần này","Enter a password for this session","输入其他密码 · 仅本次","別のパスワードを入力 · 今回のみ"),()=>JoinWifi(owner,item));
                                option(T("Quay lại","Back","返回","戻る"),()=>show(0));
                            };
                        }
                        else if(!item.saved&&item.available){
                            row.subtitle=item.quality+"%   ·   "+(item.windowsOnly?"Windows ↗":item.needsPassword?item.security+"  ·  "+connect:T("Mạng mở","Open","开放","オープン"));
                            row.click=()=>{if(item.windowsOnly)SystemPage(pages[0]);else JoinWifi(owner,item);};
                        }
                        choices.Add(row);
                    }
                    if(offline.Length>0)option(saved+"   ·   "+T("Ngoài vùng","Out of range","不在范围内","圏外")+"   ("+offline.Length+")",()=>{
                        version++;choices.Clear();offset=0;summary=saved;
                        option(T("Quét lại","Scan again","重新扫描","再スキャン"),()=>show(0));
                        foreach(var network in offline)choices.Add(new QuickRow{title=network.profile,glyph=symbols[0],
                            subtitle=T("Quét lại để tìm mạng","Scan again to find this network","重新扫描以查找网络","再スキャンして検索"),click=()=>show(0)});
                    });
                    if(networks.Count==0)summary=T("Chưa thấy mạng · Nhấn quét lại","No networks · Refresh","未发现网络 · 刷新","ネットワークなし · 更新");
                    option(T("Mạng khác","Other networks","其他网络","ほかのネットワーク")+"   ↗",()=>SystemPage(pages[0]));
                    };
                    if(smoke)displayNetworks(new List<KnownNetwork>{
                        new KnownNetwork{profile="Studio 5 GHz",quality=96,connected=true,available=true},
                        new KnownNetwork{profile="Café Wi-Fi",quality=76,available=true},
                        new KnownNetwork{profile="Office",quality=-1}
                    },false);
                    else{
                        var cached=await Task.Run(()=>KnownNetwork.Read());
                        if(!valid(ticket))return;
                        if(cached.Any(n=>n.available||n.connected)){
                            displayNetworks(cached,true);loading=false;repaint();
                        }
                        var fresh=await Task.Run(()=>KnownNetwork.Read(true));
                        if(!valid(ticket)||changing)return;
                        if(choices.Count==0||(offset==0&&Control.MouseButtons==MouseButtons.None))displayNetworks(fresh,false);
                        else summary=T("Danh sách Windows","Windows list","Windows 列表","Windows 一覧");
                    }
                }else if(index==1||index==14){
                    bool paired=index==1;
                    var devices=smoke?new List<Accessory>{
                        new Accessory{name="Headphones",paired=paired,connected=paired,speaker=new Output{active=true}},
                        new Accessory{name="Wireless mouse",paired=paired}
                    }:await Task.Run(()=>Accessory.Read(paired));
                    if(!valid(ticket))return;
                    summary=(paired?T("Đã ghép đôi","Paired","已配对","ペアリング済み"):T("Có thể ghép đôi","Available to pair","可配对","ペアリング可能"))+"   ·   "+devices.Count;
                    if(paired)choices.Add(new QuickRow{glyph=symbols[14],title=names[14],click=()=>show(14)});
                    foreach(var device in devices){
                        var item=device;
                        var row=new QuickRow{title=item.name,selected=item.connected,glyph=item.speaker==null?symbols[1]:"\uE7F6"};
                        if(!paired){
                            row.subtitle=T("Ghép đôi","Pair","配对","ペアリング");row.click=()=>run(()=>item.Pair(),false);
                        }else if(item.speaker!=null){
                            row.subtitle=item.connected?connected+"   ·   "+disconnect:connect;
                            row.click=()=>run(()=>Task.Run(()=>item.speaker.Bluetooth(!item.connected)),true);
                        }else{
                            row.subtitle=(item.connected?connected:T("Tự kết nối khi sẵn sàng","Reconnects when available","可用时自动连接","利用可能時に自動接続"))+"  ·  Windows ↗";
                            row.click=()=>SystemPage(pages[1]);
                        }
                        choices.Add(row);
                    }
                    if(!paired&&devices.Count==0)option(system+" ↗",()=>SystemPage(pages[1]));
                }else if(index==9){
                    var displays=Screen.AllScreens;
                    summary=T("Đang dùng","Active","使用中","使用中")+"   ·   "+displays.Length;
                    for(int n=0;n<displays.Length;n++){
                        var screen=displays[n];
                        choices.Add(new QuickRow{title=T("Màn hình ","Display ","显示器 ","ディスプレイ ")+(n+1),
                            subtitle=screen.Bounds.Width+" × "+screen.Bounds.Height+(screen.Primary?"   ·   "+T("Chính","Primary","主屏","メイン"):""),
                            glyph=symbols[10],selected=screen.Primary,click=()=>show(10)});
                    }
                    option(T("Chế độ trình chiếu","Projection mode","投影模式","表示モード"),()=>show(10));
                    option(T("Kết nối không dây","Wireless connection","无线连接","ワイヤレス接続")+"   ↗",()=>{if(!smoke)WindowsPanel(75);});
                    if(!smoke){
                        var receiverNames=await Task.Run(async ()=>{
                            try{
                                var operation=global::Windows.Devices.Enumeration.DeviceInformation.FindAllAsync(global::Windows.UI.ViewManagement.ProjectionManager.GetDeviceSelector());
                                var pending=operation.AsTask();
                                if(await Task.WhenAny(pending,Task.Delay(4200))!=pending){operation.Cancel();return new string[0];}
                                return (await pending).Where(r=>!String.IsNullOrWhiteSpace(r.Name)).Select(r=>r.Name).Distinct().ToArray();
                            }catch(Exception){return new string[0];}
                        });
                        if(!valid(ticket))return;
                        foreach(string name in receiverNames)choices.Add(new QuickRow{title=name,subtitle=connect+"   ·   Windows ↗",glyph=symbols[9],click=()=>WindowsPanel(75)});
                    }
                }else if(index==11){
                    var outputs=smoke?new List<Output>{
                        new Output{name="Speakers",current=true,active=true},
                        new Output{name="Headphones",active=true}
                    }:await Task.Run(()=>Output.Read(false));
                    if(!valid(ticket))return;
                    summary=T("Chọn thiết bị phát","Select a playback device","选择播放设备","再生デバイスを選択");
                    foreach(var output in outputs){
                        var item=output;
                        choices.Add(new QuickRow{title=item.name,selected=item.current,glyph=symbols[11],
                            subtitle=item.current?T("Đang dùng","Current output","使用中","使用中"):T("Đặt làm mặc định","Set as default","设为默认","既定に設定"),
                            click=()=>{if(!item.current)run(()=>Task.Run(()=>item.Use()),false);}});
                    }
                    if(outputs.Count==0)summary=T("Không thấy thiết bị âm thanh","No audio output found","没有音频输出设备","出力デバイスなし");
                    option(T("Bật / tắt tiếng","Mute / unmute","静音","ミュート"),()=>{volume=Sound(-2);resultText=volume<0?failed:volume+"%";});
                    option(T("Bộ trộn âm lượng","Volume mixer","音量合成器","音量ミキサー"),()=>Mixer(owner));
                }
            }catch(UnauthorizedAccessException){
                if(valid(ticket)){
                    resultText=T("Windows chặn quyền xem mạng","Windows blocked network access","Windows 已阻止网络访问","ネットワークへのアクセスが拒否されました");
                    option(T("Quyền vị trí","Location permission","位置权限","位置情報の許可")+" ↗",()=>SystemPage("privacy-location"));
                }
            }catch(Exception){if(valid(ticket)){
                resultText=index==0?T("Không quét được · Kiểm tra Wi-Fi","Scan failed · Check Wi-Fi","扫描失败，请检查 Wi-Fi","スキャン失敗 · Wi-Fi を確認"):failed;
                if(index==0)option(T("Thử lại","Retry","重试","再試行"),()=>show(0));
                option(system+" ↗",()=>SystemPage(pages[index]));
            }}
            finally{if(valid(ticket)){loading=false;repaint();}}
        };
        Action<int> light=null;
        Action<uint> display=mode=>{
            if(smoke)return;
            resultText=SetDisplayConfig(0,IntPtr.Zero,0,IntPtr.Zero,0x80|mode)==0?applied:failed;
        };
        Action<string> powerMode=id=>{
            if(smoke)return;
            var scheme=new Guid(id);
            try{resultText=PowerSetActiveOverlayScheme(ref scheme)==0?applied:failed;}catch(EntryPointNotFoundException){resultText=failed;}
        };
        Action readHotspot=async ()=>{
            int ticket=version;
            var state=smoke?"0 / 8":await Task.Run(()=>HotspotInfo());
            if(!valid(ticket))return;
            summary=state==null?T("Không có dữ liệu","Status unavailable","状态不可用","状態不明"):
                state=="off"?offText:onText+"   ·   "+state+" "+T("thiết bị","devices","台设备","台");
            repaint();
        };
        show=index=>{
            version++;detail=index;choices.Clear();resultText=null;summary="";offset=0;loading=false;
            if(index<0)return;
            if(devicePage(index)){loadDevices(index);return;}
            switch(index){
                case 2:
                    summary=T("Điều khiển từng kết nối","Individual connections","单独控制连接","個別の接続");
                    for(int k=0;k<2;k++){
                        int n=k;
                        var row=new QuickRow{title=names[n],glyph=symbols[n],click=()=>show(n)};
                        if(radios[n]!=null||smoke){
                            row.selected=smoke||radios[n].State==RadioState.On;
                            row.subtitle=row.selected?onText:offText;
                            row.click=()=>toggle(n);
                        }
                        choices.Add(row);
                    }
                    break;
                case 3:
                    option(T("Kính lúp +","Zoom in","放大","拡大"),()=>ShellChord(91,187));
                    option(T("Kính lúp −","Zoom out","缩小","縮小"),()=>ShellChord(91,189));
                    option(T("Tắt kính lúp","Exit magnifier","关闭放大镜","拡大鏡を終了"),()=>ShellChord(91,27));
                    option(T("Trình đọc màn hình","Narrator","讲述人","ナレーター"),()=>ShellChord(91,17,13));
                    option(T("Bàn phím ảo","On-screen keyboard","屏幕键盘","スクリーン キーボード"),()=>ShellChord(91,17,79));
                    option(T("Bộ lọc màu","Color filters","颜色筛选器","カラー フィルター")+"   ·   Win + Ctrl + C",()=>ShellChord(91,17,67));
                    option(T("Cài đặt bộ lọc màu","Color filter settings","颜色筛选设置","カラーフィルター設定")+"   ↗",()=>SystemPage("easeofaccess-colorfilter"));
                    var contrast=ContrastState(false);
                    if(contrast.HasValue)choices.Add(new QuickRow{
                        title=T("Tương phản cao","High contrast","高对比度","ハイコントラスト"),
                        selected=contrast.Value,subtitle=contrast.Value?onText:offText,
                        click=()=>{if(ContrastState(true).HasValue)show(3);else resultText=failed;}
                    });
                    option(T("Độ tương phản","Contrast themes","对比度主题","コントラスト テーマ")+"   ↗",()=>SystemPage("easeofaccess-highcontrast"));
                    var keyNames=new[]{T("Phím dính","Sticky keys","粘滞键","固定キー"),T("Lọc phím","Filter keys","筛选键","フィルター キー"),T("Âm báo phím khóa","Toggle keys","切换键","切り替えキー")};
                    for(int k=0;k<3;k++){
                        uint query=new uint[]{0x3a,0x32,0x34}[k];
                        var active=KeyState(query,false);
                        var keyRow=new QuickRow{title=keyNames[k],selected=active==true,subtitle=active.HasValue?(active.Value?onText:offText):failed};
                        if(active.HasValue)keyRow.click=()=>{
                            var updated=KeyState(query,true);
                            if(!updated.HasValue){resultText=failed;return;}
                            keyRow.selected=updated.Value;keyRow.subtitle=updated.Value?onText:offText;resultText=null;
                        };
                        choices.Add(keyRow);
                    }
                    option(T("Bàn phím","Keyboard","键盘","キーボード")+"   ↗",()=>SystemPage("easeofaccess-keyboard"));break;
                case 4:case 12:
                    var power=SystemInformation.PowerStatus;
                    summary=HasBattery()?BatteryText()+"   ·   "+(Charging(power)?T("Đang sạc","Charging","充电中","充電中"):
                        power.PowerLineStatus==PowerLineStatus.Online?T("Đã cắm nguồn","Plugged in","已接通电源","電源接続中"):
                        T("Đang dùng pin","On battery","使用电池","バッテリー使用中")):"AC";
                    if(HasBattery()&&power.PowerLineStatus==PowerLineStatus.Offline&&power.BatteryLifeRemaining>0)
                        summary+="   ·   "+TimeSpan.FromSeconds(power.BatteryLifeRemaining).ToString(@"hh\:mm");
                    string[] labels={T("Hiệu quả năng lượng","Best power efficiency","最佳能效","最適な電力効率"),T("Cân bằng","Balanced","平衡","バランス"),T("Hiệu năng cao","Best performance","最佳性能","最適なパフォーマンス")};
                    string[] ids={"961cc777-2547-4f9d-8174-7d86181b8a7a","00000000-0000-0000-0000-000000000000","ded574b5-45a0-4f42-8737-46345c09c238"};
                    for(int k=0;k<3;k++){
                        var id=ids[k];
                        choices.Add(new QuickRow{title=labels[k],selected=!smoke&&IsPowerMode(id),click=()=>{
                            powerMode(id);if(resultText==applied){show(index);resultText=applied;}
                        }});
                    }
                    var saver=new QuickRow{title=T("Tiết kiệm pin","Battery saver","节电模式","バッテリー節約")+"   ↗",click=()=>SystemPage("batterysaver")};
                    try{
                        var state=global::Windows.System.Power.PowerManager.EnergySaverStatus;
                        saver.selected=state==global::Windows.System.Power.EnergySaverStatus.On;
                        if(state!=global::Windows.System.Power.EnergySaverStatus.Disabled)saver.subtitle=saver.selected?onText:offText;
                    }catch(Exception){}
                    choices.Add(saver);break;
                case 5:
                    option(T("Phụ đề trực tiếp","Live captions","实时字幕","ライブ キャプション")+"    Win + Ctrl + L",()=>ShellChord(91,17,76));
                    option(T("Kiểu phụ đề","Caption style","字幕样式","字幕のスタイル")+"   ↗",()=>SystemPage(pages[5]));break;
                case 7:
                    readHotspot();
                    option(T("Bật / tắt điểm phát","Toggle mobile hotspot","切换移动热点","ホットスポット切替"),()=>{
                    if(changing||smoke)return;
                    changing=true;resultText=busy;int ticket=version;
                    SwitchHotspot(status=>{changing=false;if(valid(ticket)){resultText=status==null?failed:null;readHotspot();repaint();}});
                });break;
                case 10:
                    option(T("Chỉ màn hình PC","PC screen only","仅电脑屏幕","PC 画面のみ"),()=>display(1));
                    option(T("Nhân đôi","Duplicate","复制","複製"),()=>display(2));
                    option(T("Mở rộng","Extend","扩展","拡張"),()=>display(4));
                    option(T("Chỉ màn hình thứ hai","Second screen only","仅第二屏幕","セカンド スクリーンのみ"),()=>display(8));break;
                case 13:
                    summary=brightness<0?failed:brightness+"%";
                    foreach(int pct in new[]{10,25,50,75,100}){
                        int value=pct;option(value+"%",()=>{if(brightness<0)resultText=failed;else light(value);});
                    }break;
            }
            if(choices.Count==0||index==2)option(names[index]+"   ·   Windows ↗",()=>SystemPage(pages[index]));
            if(index==3)summary=T("Trợ năng bàn phím và màn hình","Keyboard and display","键盘和显示","キーボードと画面");
        };
        Action<int> scroll=step=>{offset=Math.Max(0,Math.Min(choices.Count-visible,offset+step));repaint();};
        var refreshBox=new Rectangle(282,10,30,30);
        var settingsBox=new Rectangle(321,10,30,30);
        var switchBox=new Rectangle(222,10,51,30);
        var upBox=new Rectangle(286,43,30,26);var downBox=new Rectangle(321,43,30,26);
        bool working=false;
        int queuedBrightness=-1;
        light=value=>{
            if(smoke)return;
            if(working){queuedBrightness=value;return;}
            working=true;
            System.Threading.ThreadPool.QueueUserWorkItem(delegate{
                int v=-1;
                try{
                    dynamic locator=Activator.CreateInstance(Type.GetTypeFromProgID("WbemScripting.SWbemLocator"));
                    dynamic svc=locator.ConnectServer(".",@"root\wmi");
                    if(value>=0)foreach(dynamic method in svc.ExecQuery("SELECT * FROM WmiMonitorBrightnessMethods WHERE Active=TRUE")){method.WmiSetBrightness(0,(byte)value);break;}
                    foreach(dynamic monitor in svc.ExecQuery("SELECT * FROM WmiMonitorBrightness WHERE Active=TRUE")){v=(int)monitor.CurrentBrightness;break;}
                }catch(Exception){}
                Post(()=>{
                    working=false;
                    if(panel==null||panel!=popup||panel.IsDisposed)return;
                    if(queuedBrightness>=0){
                        int pending=queuedBrightness;queuedBrightness=-1;light(pending);return;
                    }
                    if(!sliding){brightness=v;repaint();}
                });
            });
        };
        Flyout(owner,"quick",370,330,(g,mouse)=>{
            if(detail>=0){
                Caption(g,"\uE76B",new Rectangle(9,8,28,34),13,Highlight,false,StringAlignment.Center,"Segoe MDL2 Assets");
                Caption(g,names[detail],new Rectangle(37,8,detail<2?178:237,34),15,fg,true);
                Action<Rectangle,string> iconButton=(r,icon)=>{
                    if(r.Contains(mouse))Surface(g,r,14,Color.FromArgb(87,accent),Color.FromArgb(25,fg));
                    Caption(g,icon,r,14,Highlight,false,StringAlignment.Center,"Segoe MDL2 Assets");
                };
                iconButton(settingsBox,"\uE713");
                if(devicePage(detail))iconButton(refreshBox,"\uE72C");
                if(detail<2&&radios[detail]!=null){
                    bool on=radios[detail].State==RadioState.On;
                    Surface(g,new Rectangle(227,15,41,20),10,on?accent:tile,on?accent:tile);
                    using(var dot=new SolidBrush(on?bg:fg))g.FillEllipse(dot,on?250:230,18,14,14);
                }
                string sub=loading?T("Đang tìm thiết bị…","Searching…","正在搜索…","検索中…"):summary;
                if(detail<2&&radios[detail]!=null&&radios[detail].State==RadioState.Off)sub=offText+"   ·   "+sub;
                if(detail==13&&brightness>=0)sub=brightness+"%";
                if(choices.Count>visible){
                    iconButton(upBox,"\uE70E");iconButton(downBox,"\uE70D");
                }
                Caption(g,resultText??sub,new Rectangle(18,41,choices.Count>visible?265:334,28),12,Highlight,true);
                for(int j=0;j<visible&&j+offset<choices.Count;j++){
                    var row=choices[j+offset];
                    var line=new Rectangle(16,72+j*49,338,44);
                    bool hot=row.click!=null&&line.Contains(mouse);
                    Surface(g,line,13,Color.FromArgb(hot?93:row.selected?70:34,accent),Color.FromArgb(row.selected?31:12,fg));
                    int left=row.glyph==null?24:47;
                    var text=row.click==null?Color.FromArgb(155,fg):fg;
                    if(row.glyph!=null)Caption(g,row.glyph,new Rectangle(16,line.Y,29,42),15,Highlight,false,StringAlignment.Center,"Segoe MDL2 Assets");
                    Caption(g,row.title,new Rectangle(left,line.Y+(row.subtitle==null?0:1),320-left,row.subtitle==null?44:23),13,text,row.selected);
                    if(row.subtitle!=null)Caption(g,row.subtitle,new Rectangle(left,line.Y+22,324-left,19),11.5f,row.selected?Highlight:Color.FromArgb(210,fg));
                    if(row.click!=null)Caption(g,row.selected?"\uE73E":"\uE76C",new Rectangle(320,line.Y,30,44),12,Highlight,false,StringAlignment.Center,"Segoe MDL2 Assets");
                }
                return;
            }
            Caption(g,resultText??T("Cài đặt nhanh","Quick settings","快速设置","クイック設定"),new Rectangle(15,6,200,34),resultText==null?15:12,fg,true);
            Caption(g,"‹    "+(page+1)+" / 2    ›",new Rectangle(255,6,96,34),14,Highlight,true,StringAlignment.Center);
            for(int i=page*6;i<Math.Min(11,page*6+6);i++){
                var r=box(i);bool hot=r.Contains(mouse);
                bool on=i<2&&radios[i]!=null&&radios[i].State==RadioState.On;
                Surface(g,r,14,Color.FromArgb(on?165:hot?94:42,accent),Color.FromArgb(on?78:hot?54:16,on?accent:fg));
                bool split=(i<2&&radios[i]!=null)||i==5;
                if(split){
                    using(var pen=new Pen(Color.FromArgb(64,fg)))g.DrawLine(pen,r.Right-29,r.Top+6,r.Right-29,r.Bottom-6);
                    r.Width-=29;
                }
                if(i==9){
                    int x=r.Left+r.Width/2-10,y=r.Top+13;
                    using(var pen=new Pen(fg,1.5f)){
                        g.DrawLines(pen,new[]{new Point(x,y+4),new Point(x,y),new Point(x+20,y),new Point(x+20,y+15),new Point(x+13,y+15)});
                        for(int radius=2;radius<=10;radius+=4)g.DrawArc(pen,x-radius,y+15-radius,2*radius,2*radius,270,90);
                    }
                }else Caption(g,symbols[i],r,18,fg,false,StringAlignment.Center,"Segoe MDL2 Assets");
                r=box(i);
                Caption(g,i==6||i==8?"↗":"›",new Rectangle(r.Right-26,r.Top,22,r.Height),16,Highlight,false,StringAlignment.Center);
                Caption(g,names[i],new Rectangle(r.Left-4,r.Bottom,114,24),12,fg,false,StringAlignment.Center);
            }
            for(int i=0;i<2;i++){
                int y=204+i*44,v=i==0?brightness:volume;
                Caption(g,i==0?"\uE706":v==0?"\uE74F":"\uE767",new Rectangle(10,y-18,34,36),17,fg,false,StringAlignment.Center,"Segoe MDL2 Assets");
                Meter(g,56,y,224,Math.Max(0,v),false);
                if(v>=0)using(var b=new SolidBrush(fg))g.FillEllipse(b,50+224*v/100,y-6,12,12);
                Caption(g,v<0?"↗":v+"%",new Rectangle(287,y-17,43,34),12,fg,true,StringAlignment.Far);
                Caption(g,i==1?"\uE9E9":"›",new Rectangle(331,y-15,25,30),14,Highlight,false,StringAlignment.Center,i==1?"Segoe MDL2 Assets":"Segoe UI");
            }
            using(var pen=new Pen(Color.FromArgb(35,fg)))g.DrawLine(pen,17,274,353,274);
            if(HasBattery())DrawBattery(g,new Rectangle(18,291,48,18),fg,true);
            else Caption(g,"AC",new Rectangle(17,283,80,34),13,fg,true);
            Caption(g,"\uE713",new Rectangle(316,281,36,38),16,fg,false,StringAlignment.Center,"Segoe MDL2 Assets");
        },pt=>{
            if(detail>=0){
                if(settingsBox.Contains(pt)){SystemPage(pages[detail]);return;}
                if(detail<2&&switchBox.Contains(pt)&&radios[detail]!=null){toggle(detail);return;}
                if(devicePage(detail)&&refreshBox.Contains(pt)){if(!loading&&!changing)show(detail);return;}
                if(pt.Y<43&&pt.X<190){show(detail==14?1:-1);return;}
                if(choices.Count>visible){
                    if(upBox.Contains(pt)){scroll(-visible);return;}
                    if(downBox.Contains(pt)){scroll(visible);return;}
                }
                int n=(pt.Y-72)/49;
                if(!changing&&(!loading||detail==9)&&pt.Y>=72&&pt.X>=16&&pt.X<354&&n<visible&&n+offset<choices.Count&&(pt.Y-72)%49<44){
                    var row=choices[n+offset];if(row.click!=null)row.click();
                }
                return;
            }
            if(pt.Y<43&&pt.X>=252){page=1-page;return;}
            for(int i=page*6;i<Math.Min(11,page*6+6);i++){
                var r=box(i);
                if(!new Rectangle(r.X,r.Y,r.Width,65).Contains(pt))continue;
                if(pt.X<r.Right-29&&pt.Y<r.Bottom){
                    if(i<2&&radios[i]!=null){toggle(i);return;}
                    if(i==5){show(i);choices[0].click();return;}
                }
                if(i==6||i==8){SystemPage(pages[i]);return;}
                show(i);return;
            }
            if(Math.Abs(pt.Y-204)<18){show(13);}
            else if(Math.Abs(pt.Y-248)<18){if(pt.X<50&&volume>=0)volume=Sound(-2);else show(11);}
            else if(pt.Y>275){
                if(pt.X<155)show(12);
                else if(pt.X>312){ClosePopup();ShowSettings(owner);}

            }
        },null,0,null,paint=>repaint=paint,(row,value,commit)=>{
            sliding=!commit;
            if(row==0){
                if(brightness<0){if(commit)show(13);return;}
                brightness=value;if(commit)light(value);
            }else{
                if(volume<0){if(commit)show(11);return;}
                volume=commit?Sound(value):value;
            }
        },()=>detail<0);
        panel=popup;if(panel!=null){
            if(smoke){
                int[] minimum={4,3,3,13,4,2,1,1,1,3,4,4,4,5,2};
                for(int i=0;i<names.Length;i++){
                    show(i);if(choices.Count<minimum[i]||loading||(i==11&&choices.Any(c=>c.title.EndsWith("%"))))Environment.Exit(9);
                    if(choices.Any(c=>String.IsNullOrWhiteSpace(c.title)||c.click==null))Environment.Exit(32);
                    if(choices.Count>visible){scroll(choices.Count);if(offset!=choices.Count-visible)Environment.Exit(33);scroll(-choices.Count);}
                    if(i==0){
                        if(choices.Count!=4||choices.Any(r=>r.click==null)||!choices[0].selected)Environment.Exit(12);
                        choices[1].click();
                        if(choices.Count!=2)Environment.Exit(34);
                        choices.Last().click();
                        choices[2].click();
                        if(choices.Count!=2||choices[1].title!="Office")Environment.Exit(12);
                    }
                    if(i==1&&(choices.Count!=3||!choices[1].selected||choices[1].click==null))Environment.Exit(13);
                    if(i==11&&(choices.Count!=4||choices.Count(c=>c.selected)!=1||choices[1].click==null))Environment.Exit(14);
                    repaint();
                }
                for(int i=0;i<7;i++)option("Item "+i,()=>{});
                scroll(visible);if(offset!=choices.Count-visible)Environment.Exit(15);
                scroll(-visible);if(offset!=0)Environment.Exit(16);
                show(-1);page=1;repaint();page=0;repaint();
            }
            panel.MouseWheel+=(o,e)=>{if(detail<0){page=e.Delta<0?1:0;repaint();}else scroll(-Math.Sign(e.Delta)*2);};
            panel.KeyDown+=(o,e)=>{
                if(e.KeyCode==Keys.Back&&detail>=0){show(detail==14?1:-1);repaint();}
                if(detail>=0&&(e.KeyCode==Keys.Up||e.KeyCode==Keys.Down))scroll(e.KeyCode==Keys.Down?1:-1);
                if(detail<0&&(e.KeyCode==Keys.Left||e.KeyCode==Keys.Right)){page=e.KeyCode==Keys.Left?0:1;repaint();}
            };
            light(-1);
            if(!smoke){
                ReadRadios(panel,radios,()=>{if(detail==2&&!changing)show(2);repaint();});
                if(initialPage>=0){show(initialPage);repaint();}
                int previousRadios=-1;
                Every(panel,1500,()=>{
                    if(sliding||changing||loading||detail>2)return;
                    int states=0;
                    for(int i=0;i<2;i++)if(radios[i]!=null)try{states|=(int)radios[i].State<<(i*4);}catch(Exception){radios[i]=null;}
                    int last=volume;
                    if(detail<0)volume=Sound();
                    if(states!=previousRadios||last!=volume){previousRadios=states;if(detail==2)show(2);repaint();}
                });
            }
        }
    }
    async void ReadRadios(Utility panel,Radio[] radios,Action repaint){
        try{
            var data=await Radio.GetRadiosAsync();
            if(panel!=popup||panel.IsDisposed)return;
            radios[0]=data.FirstOrDefault(r=>r.Kind==RadioKind.WiFi);
            radios[1]=data.FirstOrDefault(r=>r.Kind==RadioKind.Bluetooth);
            repaint();
        }catch(Exception){/* Settings links remain available on unsupported devices. */}
    }
    async void ToggleRadio(Radio radio,Action<bool> done){
        bool ok=false;
        try{
            var target=radio.State==RadioState.On?RadioState.Off:RadioState.On;
            if(await Radio.RequestAccessAsync()==RadioAccessStatus.Allowed)
                ok=await radio.SetStateAsync(target)==RadioAccessStatus.Allowed;
        }catch(Exception){}
        done(ok);
    }
    DateTime focusUntil;
    Timer focusTimer;
    void FocusSession(){
        if(focusTimer!=null){focusTimer.Dispose();focusTimer=null;focusUntil=DateTime.MinValue;return;}
        focusUntil=DateTime.UtcNow.AddMinutes(opt.focusMinutes);
        focusTimer=new Timer{Interval=1000};
        focusTimer.Tick+=(o,e)=>{
            if(DateTime.UtcNow<focusUntil)return;
            FocusSession();
            if(tray!=null)tray.ShowBalloonTip(5000,"Focus",T("Đã kết thúc phiên tập trung.","Focus session complete.","专注已结束。","集中が終了しました。"),ToolTipIcon.Info);
            System.Media.SystemSounds.Asterisk.Play();
        };
        focusTimer.Start();
    }
    void Calendar(Form owner){
        var culture=System.Globalization.CultureInfo.GetCultureInfo(new[]{"vi-VN","en-US","zh-CN","ja-JP"}[lang]);
        var month=new DateTime(DateTime.Today.Year,DateTime.Today.Month,1);
        var selected=DateTime.Today;
        int first=(int)culture.DateTimeFormat.FirstDayOfWeek;
        var prev=new Rectangle(246,69,32,32);var next=new Rectangle(284,69,32,32);
        var today=new Rectangle(17,356,89,36);var native=new Rectangle(151,356,123,36);
        var minus=new Rectangle(111,356,36,36);var plus=new Rectangle(280,356,36,36);
        Func<int,DateTime> date=i=>month.AddDays(i-((int)month.DayOfWeek+7-first)%7);
        long lastMinute=-1;bool ticking=false;Action redraw=null;
        Flyout(owner,"clock",336,410,(g,mouse)=>{
            var now=DateTime.Now;
            lastMinute=now.Ticks/TimeSpan.TicksPerMinute;ticking=focusTimer!=null;
            Caption(g,now.ToString("HH:mm"),new Rectangle(19,12,110,46),30,fg,true);
            Caption(g,now.ToString("ddd, dd MMM yyyy",culture),new Rectangle(128,16,187,42),13,fg,false,StringAlignment.Far);
            Caption(g,month.ToString("Y",culture),new Rectangle(19,65,220,40),16,Highlight,true);
            foreach(var r in new[]{prev,next,today,native}){
                int a=r.Contains(mouse)?84:30;
                Surface(g,r,r.Height/2,Color.FromArgb(a,accent),Color.FromArgb(a/2,fg));
            }
            Caption(g,"\uE76B",prev,13,fg,false,StringAlignment.Center,"Segoe MDL2 Assets");
            Caption(g,"\uE76C",next,13,fg,false,StringAlignment.Center,"Segoe MDL2 Assets");
            for(int i=0;i<7;i++)Caption(g,culture.DateTimeFormat.AbbreviatedDayNames[(first+i)%7],new Rectangle(14+44*i,107,44,28),12,Highlight,true,StringAlignment.Center);
            for(int i=0;i<42;i++){
                var day=date(i);
                var r=new Rectangle(19+44*(i%7),136+34*(i/7),34,34);
                bool active=day==selected;
                if(active||r.Contains(mouse))using(var fill=new SolidBrush(active?Highlight:Color.FromArgb(55,fg)))g.FillEllipse(fill,r);
                if(!active&&day==now.Date)using(var pen=new Pen(Highlight,1.5f))g.DrawEllipse(pen,r);
                Caption(g,day.Day.ToString(),r,14,active?bg:day.Month==month.Month?fg:Color.FromArgb(128,fg),active,StringAlignment.Center);
            }
            Caption(g,T("Hôm nay","Today","今天","今日"),today,13,fg,true,StringAlignment.Center);
            var remaining=Math.Max(0,(int)Math.Ceiling((focusUntil-DateTime.UtcNow).TotalSeconds));
            if(focusTimer==null){
                foreach(var key in new[]{minus,plus}){
                    Surface(g,key,18,Color.FromArgb(key.Contains(mouse)?90:45,accent),Color.FromArgb(14,fg));
                    Caption(g,key==minus?"−":"+",key,18,fg,false,StringAlignment.Center);
                }
            }
            Caption(g,focusTimer==null?"▶  Focus  "+opt.focusMinutes+"m":"■   "+(remaining/60)+":"+(remaining%60).ToString("00"),native,13,fg,true,StringAlignment.Center);
        },pt=>{
            if(prev.Contains(pt)&&month.Year>2)month=month.AddMonths(-1);
            else if(next.Contains(pt)&&month.Year<9998)month=month.AddMonths(1);
            else if(focusTimer==null&&(minus.Contains(pt)||plus.Contains(pt))){
                int value=Math.Max(5,Math.Min(180,opt.focusMinutes+(minus.Contains(pt)?-5:5)));
                if(opt.focusMinutes!=value){opt.focusMinutes=value;Save();}
            }else if(native.Contains(pt)){if(!smoke)FocusSession();}
            else if(today.Contains(pt)){selected=DateTime.Today;month=selected.AddDays(1-selected.Day);}
            else if(new Rectangle(14,136,308,204).Contains(pt))selected=date((pt.Y-136)/34*7+(pt.X-14)/44);
        },null,0,null,paint=>redraw=paint);
        if(popup!=null&&redraw!=null)Every(popup,1000,()=>{
            if(ticking||focusTimer!=null||lastMinute!=DateTime.Now.Ticks/TimeSpan.TicksPerMinute)redraw();
        });
    }
    class ToggleSwitch:CheckBox{
        public Color Tint;
        protected override void OnPaint(PaintEventArgs e){
            var g=e.Graphics;g.Clear(Parent.BackColor);
            var box=new Rectangle(Width-46,Height/2-11,42,22);
            var fill=Checked?Tint:Mix(Parent.BackColor,ForeColor,34);
            Surface(g,box,11,fill,fill);
            using(var b=new SolidBrush(fill.GetBrightness()>.58f?Rgb(0x192131):Color.White))
                g.FillEllipse(b,box.Left+(Checked?23:3),box.Top+3,16,16);
            TextRenderer.DrawText(g,Text,Font,new Rectangle(0,0,Width-52,Height),ForeColor,TextFormatFlags.VerticalCenter|TextFormatFlags.WordBreak|TextFormatFlags.NoPrefix);
            if(Focused&&ShowFocusCues)ControlPaint.DrawFocusRectangle(g,ClientRectangle);
        }
    }
    // Single owner-drawn picker for displays, formats and font families.
    sealed class Picker : Button{
        readonly Desk desk;
        readonly string[] options;
        public int SelectedIndex{get;private set;}
        public Picker(Desk d,string[] list,int current){
            desk=d;options=list;SelectedIndex=Math.Min(list.Length-1,Math.Max(0,current));Text=options[SelectedIndex];
            Cursor=Cursors.Hand;Height=30;DoubleBuffered=true;FlatStyle=FlatStyle.Flat;
            FlatAppearance.BorderSize=0;UseMnemonic=false;
        }
        protected override void OnPaint(PaintEventArgs e){
            var g=e.Graphics;g.Clear(Parent.BackColor);
            var r=new Rectangle(1,1,Width-3,Height-3);
            Surface(g,r,12,Mix(desk.tile,desk.accent,Focused?26:13),desk.tile);
            Caption(g,Text,new Rectangle(11,0,Width-45,Height),13,desk.fg);
            Caption(g,"\uE70D",new Rectangle(Width-31,0,24,Height),11,desk.Highlight,false,StringAlignment.Center,"Segoe MDL2 Assets");
        }
        protected override void OnClick(EventArgs e){
            base.OnClick(e);
            var host=FindForm();
            if(host==null||host.IsDisposed)return;
            // The anchored glass form hides on deactivation. Keep the list in its
            // client area so picking a value never transfers activation to another HWND.
            var at=host.PointToClient(PointToScreen(Point.Empty));
            int above=at.Y-12,below=host.ClientSize.Height-at.Y-Height-12;
            int count=Math.Min(Math.Min(options.Length,9),Math.Max(1,(Math.Max(above,below)-10)/31));
            int h=10+count*31;
            var list=new ChoiceList(desk,options,SelectedIndex,count);
            list.Bounds=new Rectangle(at.X,below>=h?at.Y+Height+4:at.Y-h-4,Width,h);
            using(var outline=Round(list.ClientRectangle,13))list.Region=new Region(outline);
            list.Choose=i=>{
                if(i>=0){SelectedIndex=i;Text=options[i];}
                if(!IsDisposed){Focus();Invalidate();}
                list.Dispose();
            };
            host.Controls.Add(list);list.BringToFront();list.Focus();
        }
        protected override bool ProcessCmdKey(ref Message m,Keys key){
            if(key==Keys.Down||key==Keys.Up||key==Keys.Enter){PerformClick();return true;}
            return base.ProcessCmdKey(ref m,key);
        }
    }
    sealed class ChoiceList:Control,IMessageFilter{
        readonly Desk d; readonly string[] entries; readonly int selected;
        int start,hot;string prefix="";DateTime last;
        public Action<int> Choose;
        readonly int VisibleRows;
        public ChoiceList(Desk desk,string[] values,int index,int count){
            d=desk;entries=values;VisibleRows=count;hot=selected=index;DoubleBuffered=true;TabStop=true;Cursor=Cursors.Hand;
            start=Math.Max(0,Math.Min(index-3,entries.Length-VisibleRows));
            Application.AddMessageFilter(this);
        }
        public bool PreFilterMessage(ref Message message){
            if(IsDisposed)return false;
            if(message.Msg==0x100&&message.WParam.ToInt32()==(int)Keys.Escape){Choose(-1);return true;}
            if((message.Msg==0x201||message.Msg==0x204||message.Msg==0xA1)&&message.HWnd!=Handle)Dispose();
            return false;
        }
        protected override void Dispose(bool disposing){
            if(disposing)Application.RemoveMessageFilter(this);
            base.Dispose(disposing);
        }
        protected override void OnLostFocus(EventArgs e){
            base.OnLostFocus(e);
            if(!IsDisposed&&IsHandleCreated)BeginInvoke((Action)(()=>{if(!IsDisposed&&!Focused)Dispose();}));
        }
        protected override void OnVisibleChanged(EventArgs e){
            base.OnVisibleChanged(e);
            if(!Visible&&Parent!=null&&!Disposing)Dispose();
        }
        void SelectRow(int i){
            hot=Math.Max(0,Math.Min(entries.Length-1,i));
            start=Math.Max(hot-VisibleRows+1,Math.Min(hot,start));Invalidate();
        }
        protected override bool IsInputKey(Keys key){
            return key==Keys.Up||key==Keys.Down||key==Keys.Enter||key==Keys.Home||key==Keys.End||base.IsInputKey(key);
        }
        protected override void OnKeyDown(KeyEventArgs e){
            if(e.KeyCode==Keys.Enter){e.SuppressKeyPress=true;Choose(hot);}
            else if(e.KeyCode==Keys.Up||e.KeyCode==Keys.Down)SelectRow(hot+(e.KeyCode==Keys.Up?-1:1));
            else if(e.KeyCode==Keys.Home||e.KeyCode==Keys.End)SelectRow(e.KeyCode==Keys.Home?0:entries.Length-1);
            else base.OnKeyDown(e);
        }
        protected override void OnKeyPress(KeyPressEventArgs e){
            if(Char.IsControl(e.KeyChar))return;
            if((DateTime.UtcNow-last).TotalSeconds>1)prefix="";
            last=DateTime.UtcNow;prefix+=e.KeyChar;
            int index=Array.FindIndex(entries,x=>x.StartsWith(prefix,StringComparison.CurrentCultureIgnoreCase));
            if(index>=0)SelectRow(index);
        }
        protected override void OnMouseWheel(MouseEventArgs e){
            start=Math.Min(entries.Length-VisibleRows,Math.Max(0,start-Math.Sign(e.Delta)*3));
            hot=start+Math.Max(0,Math.Min(VisibleRows-1,(e.Y-5)/31));Invalidate();
        }
        protected override void OnMouseMove(MouseEventArgs e){int i=start+(e.Y-5)/31;if(e.Y>=5&&e.Y<Height-5&&i!=hot&&i<entries.Length){hot=i;Invalidate();}}
        protected override void OnMouseClick(MouseEventArgs e){int i=start+(e.Y-5)/31;if(e.Button==MouseButtons.Left&&e.Y>=5&&e.Y<Height-5&&i<entries.Length)Choose(i);}
        protected override void OnPaint(PaintEventArgs e){
            var g=e.Graphics;g.Clear(d.PanelColor);
            Surface(g,new Rectangle(0,0,Width-1,Height-1),13,Mix(d.PanelColor,d.accent,9),d.PanelColor);
            for(int n=0;n<VisibleRows;n++){
                int i=n+start;var r=new Rectangle(5,5+n*31,Width-11,30);
                if(hot==i||selected==i)Surface(g,r,10,Color.FromArgb(i==hot?75:38,d.accent),Color.FromArgb(15,d.fg));
                Caption(g,entries[i],new Rectangle(14,r.Top,Width-58,r.Height),13,d.fg);
                if(i==selected)Caption(g,"\uE73E",new Rectangle(Width-38,r.Top,26,r.Height),13,d.Highlight,false,StringAlignment.Center,"Segoe MDL2 Assets");
            }
            if(entries.Length>VisibleRows)using(var pen=new Pen(d.Highlight,3){StartCap=LineCap.Round,EndCap=LineCap.Round}){
                int size=Math.Max(18,(Height-18)*VisibleRows/entries.Length);
                int y=9+start*(Height-size-18)/(entries.Length-VisibleRows);
                g.DrawLine(pen,Width-5,y,Width-5,y+size);
            }
        }
    }
    sealed class Stepper:Control{
        readonly Desk desk;
        readonly int min,max;
        int hot;
        public int Value{get;private set;}
        public Stepper(Desk d,int min,int max,int current){
            desk=d;this.min=min;this.max=max;Height=32;Value=current;
            DoubleBuffered=true;TabStop=true;Cursor=Cursors.Hand;
            MouseWheel+=(o,e)=>Step(Math.Sign(e.Delta));
            MouseLeave+=(o,e)=>{hot=0;Invalidate();};
            GotFocus+=(o,e)=>Invalidate();LostFocus+=(o,e)=>Invalidate();
        }
        void Step(int amount){Value=Math.Max(min,Math.Min(max,Value+amount));Invalidate();}
        int ButtonAt(int x){return x<35?-1:x>=Width-35?1:0;}
        protected override void OnMouseDown(MouseEventArgs e){
            if(e.Button!=MouseButtons.Left)return;
            Focus();
            int button=ButtonAt(e.X);
            dragging=button==0&&e.X<=Width-89;
            if(button!=0)Step(button);else if(dragging){Capture=true;Seek(e.X);}
        }
        bool dragging;
        void Seek(int x){Step(min+(int)Math.Round((max-min)*(x-42.0)/Math.Max(1,Width-139))-Value);}
        protected override void OnMouseMove(MouseEventArgs e){
            if(dragging&&e.Button==MouseButtons.Left){Seek(e.X);return;}
            int side=ButtonAt(e.X);if(hot!=side){hot=side;Invalidate();}
        }
        protected override void OnMouseCaptureChanged(EventArgs e){dragging=false;base.OnMouseCaptureChanged(e);}
        protected override bool ProcessCmdKey(ref Message m,Keys key){
            if(key==Keys.Left||key==Keys.Down||key==Keys.Subtract){Step(-1);return true;}
            if(key==Keys.Right||key==Keys.Up||key==Keys.Add){Step(1);return true;}
            return base.ProcessCmdKey(ref m,key);
        }
        protected override void OnPaint(PaintEventArgs e){
            var g=e.Graphics;g.Clear(Parent.BackColor);
            Surface(g,new Rectangle(1,1,Width-3,Height-3),14,Mix(desk.tile,desk.accent,Focused?20:9),desk.tile);
            foreach(int s in new[]{-1,1}){
                bool enabled=s<0?Value>min:Value<max;
                var rect=new Rectangle(s<0?5:Width-30,4,24,24);
                if(hot==s&&enabled)Surface(g,rect,12,Color.FromArgb(88,desk.accent),Color.FromArgb(35,desk.fg));
                Caption(g,s<0?"−":"+",rect,17,enabled?desk.fg:Color.FromArgb(95,desk.fg),false,StringAlignment.Center);
            }
            int right=Width-97,x=42+(right-42)*(Value-min)/(max-min);
            using(var rail=new Pen(Color.FromArgb(67,desk.fg),4){StartCap=LineCap.Round,EndCap=LineCap.Round})g.DrawLine(rail,42,16,right,16);
            using(var fill=new Pen(desk.Highlight,4){StartCap=LineCap.Round,EndCap=LineCap.Round})g.DrawLine(fill,42,16,x,16);
            using(var tip=new SolidBrush(desk.Highlight))g.FillEllipse(tip,x-5,11,10,10);
            Caption(g,Value+" px",new Rectangle(right+7,0,55,Height),12,desk.fg,true,StringAlignment.Center);
        }
    }
    static string[] fontNames;
    static string[] Fonts(){
        if(fontNames==null){
            var families=FontFamily.Families;
            try{fontNames=families.Select(v=>v.Name).ToArray();}
            finally{foreach(var family in families)family.Dispose();}
        }
        return fontNames;
    }
    static string HexInk(Color c){return "#"+(c.ToArgb()&0xffffff).ToString("X6");}
    static Color InkHsv(double h,double s,double v){
        Func<int,int> component=n=>{
            double k=(n+h/60)%6;
            return (int)Math.Round(255*v*(1-s*Math.Max(0,Math.Min(1,Math.Min(k,4-k)))));
        };
        return Color.FromArgb(component(5),component(3),component(1));
    }
    Color? ClockColour(Form parent,Tile source){
        using(var f=new Utility{FormBorderStyle=FormBorderStyle.None,StartPosition=FormStartPosition.Manual,
            ClientSize=new Size(286,318),ShowInTaskbar=false,TopMost=parent.TopMost,ForeColor=fg,Font=parent.Font,KeyPreview=true}){
            var pt=source.PointToScreen(Point.Empty);var area=Screen.FromPoint(pt).WorkingArea;
            f.Location=new Point(Math.Max(area.Left,Math.Min(area.Right-f.Width,pt.X)),
                Math.Max(area.Top,Math.Min(area.Bottom-f.Height,pt.Y-f.Height-5>=area.Top?pt.Y-f.Height-5:pt.Y+source.Height+5)));
            // ShowDialog owns the modal. Never replace its owner with a separate blur window.
            StylePanel(f,false);
            var plane=new Rectangle(17,17,252,140);var hue=new Rectangle(18,174,250,12);
            var hex=new TextBox{BorderStyle=BorderStyle.None,BackColor=tile,ForeColor=fg,TextAlign=HorizontalAlignment.Center,
                Location=new Point(65,207),Width=107,MaxLength=7,Text=HexInk(source.Chip)};
            var ok=Btn(T("Chọn","Select","选择","決定"),()=>f.DialogResult=DialogResult.OK,84);
            ok.Location=new Point(186,199);f.AcceptButton=ok;
            f.Controls.AddRange(new Control[]{hex,ok});
            double h=0,s=0,v=0;bool editing=false;int drag=0;
            Action<Color> set=c=>{
                h=c.GetHue();int max=Math.Max(c.R,Math.Max(c.G,c.B));v=max/255d;
                s=max==0?0:1-Math.Min(c.R,Math.Min(c.G,c.B))/(double)max;
            };
            set(source.Chip);
            Action sync=()=>{editing=true;hex.Text=HexInk(InkHsv(h,s,v));editing=false;ok.Enabled=true;hex.ForeColor=fg;f.Invalidate();};
            hex.TextChanged+=(o,e)=>{
                if(editing)return;
                string code=hex.Text.TrimStart('#');
                ok.Enabled=code.Length==6&&code.All(Uri.IsHexDigit);
                hex.ForeColor=ok.Enabled?fg:Color.IndianRed;
                if(ok.Enabled){set(ColorTranslator.FromHtml("#"+code));f.Invalidate();}
            };
            f.Paint+=(o,e)=>{
                var g=e.Graphics;g.SmoothingMode=SmoothingMode.AntiAlias;
                using(var shape=Round(plane,11))
                using(var sat=new LinearGradientBrush(plane,Color.White,InkHsv(h,1,1),0f))
                using(var value=new LinearGradientBrush(plane,Color.FromArgb(0,0,0,0),Color.Black,90f)){
                    g.FillPath(sat,shape);g.FillPath(value,shape);
                }
                using(var band=Round(hue,6))
                using(var gradient=new LinearGradientBrush(hue,Color.Red,Color.Red,0f)){
                    gradient.InterpolationColors=new ColorBlend{Colors=new[]{Color.Red,Color.Yellow,Color.Lime,Color.Cyan,Color.Blue,Color.Magenta,Color.Red},
                        Positions=new[]{0f,1f/6,2f/6,.5f,4f/6,5f/6,1f}};
                    g.FillPath(gradient,band);
                }
                foreach(var dot in new[]{new Point(plane.X+(int)(s*plane.Width),plane.Y+(int)((1-v)*plane.Height)),
                    new Point(hue.Left+(int)(h*hue.Width/360),hue.Top+6)}){
                    using(var pen=new Pen(Color.FromArgb(120,Color.Black),4))g.DrawEllipse(pen,dot.X-6,dot.Y-6,12,12);
                    using(var pen=new Pen(Color.White,2))g.DrawEllipse(pen,dot.X-6,dot.Y-6,12,12);
                }
                using(var chip=new SolidBrush(InkHsv(h,s,v)))g.FillEllipse(chip,18,201,30,30);
                Surface(g,new Rectangle(56,199,124,34),11,tile,tile);
            };
            Action<Point> move=p=>{
                Func<double,double> limit=x=>Math.Max(0,Math.Min(x,1));
                if(drag==1){s=limit((p.X-plane.X)/(double)plane.Width);v=1-limit((p.Y-plane.Y)/(double)plane.Height);}
                else if(drag==2)h=360*limit((p.X-hue.Left)/(double)hue.Width);
                else return;
                sync();
            };
            f.MouseDown+=(o,e)=>{
                if(e.Button!=MouseButtons.Left)return;
                drag=Rectangle.Inflate(plane,4,4).Contains(e.Location)?1:Rectangle.Inflate(hue,5,7).Contains(e.Location)?2:0;
                if(drag!=0){f.Capture=true;move(e.Location);}
            };
            f.MouseMove+=(o,e)=>{if(drag!=0&&f.Capture)move(e.Location);};
            f.MouseUp+=(o,e)=>{drag=0;f.Capture=false;};
            var presets=new[]{Color.White,Color.Black}.Concat(accents.Select(c=>Rgb(c))).Take(12).ToArray();
            for(int i=0;i<presets.Length;i++){
                Color c=presets[i];var b=Btn("",()=>{set(c);sync();},36);
                b.Location=new Point(16+i%6*43,242+i/6*33);b.Height=30;
                b.AccessibleName=HexInk(c);((Tile)b).Chip=c;f.Controls.Add(b);
            }
            f.KeyDown+=(o,e)=>{if(e.KeyCode==Keys.Escape)f.DialogResult=DialogResult.Cancel;};
            f.Deactivate+=(o,e)=>{if(f.Visible&&f.DialogResult==DialogResult.None)f.DialogResult=DialogResult.Cancel;};
            if(smoke){
                f.Location=new Point(-30000,0);
                f.Shown+=(o,e)=>f.BeginInvoke((Action)(()=>{
                    hex.Text="#BAD";
                    if(ok.Enabled)Environment.Exit(24);
                    hex.Text="#EEDEF0";ok.PerformClick();
                }));
            }
            return f.ShowDialog(parent)==DialogResult.OK?(Color?)InkHsv(h,s,v):null;
        }
    }
    void ShowSettings(Form anchor=null){
        ClosePopup();
        if(settings!=null&&!settings.IsDisposed&&(anchor!=null||settings.FormBorderStyle==FormBorderStyle.None)){
            settings.Dispose();settings=null;
        }
        if(settings!=null&&!settings.IsDisposed){
            settings.Show();settings.WindowState=FormWindowState.Normal;settings.Activate();return;
        }
        settings=new Utility{Text="WorkSpace   /   Desktop Preview",ShowInTaskbar=false,BackColor=bg,ForeColor=fg,
            StartPosition=FormStartPosition.CenterScreen,ClientSize=new Size(512,Math.Min(452,Screen.PrimaryScreen.WorkingArea.Height-70)),
            MinimumSize=new Size(510,420),MaximizeBox=false,Font=new Font("Segoe UI",10)};
        var f=settings;f.Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        bool choosingColour=false;
        if(anchor!=null){
            f.FormBorderStyle=FormBorderStyle.None;f.TopMost=true;f.StartPosition=FormStartPosition.Manual;
            f.Location=Anchor(anchor,f.Width,f.Height);StylePanel(f);
            f.Deactivate+=(o,e)=>Post(()=>{if(!choosingColour&&!f.IsDisposed&&f.Visible&&f.Enabled&&!f.ContainsFocus&&popup==null&&Form.ActiveForm!=f)f.Hide();});
            f.KeyPreview=true;f.KeyDown+=(o,e)=>{if(e.KeyCode==Keys.Escape)f.Hide();};
        }
        if(anchor==null)StylePanel(f);
        f.FormClosing+=(o,e)=>{if(e.CloseReason==CloseReason.UserClosing&&(!standalone||anchor!=null)){e.Cancel=true;f.Hide();}};
        f.FormClosed+=(o,e)=>{if(standalone&&anchor==null)Post(ExitThread);};
        f.Resize+=(o,e)=>{if(f.WindowState==FormWindowState.Minimized)f.Hide();};
        var nav=new FlowLayoutPanel{Dock=DockStyle.Top,Height=60,Padding=new Padding(14,10,0,0),WrapContents=false};
        var host=new Panel{Dock=DockStyle.Fill};
        var bottom=new FlowLayoutPanel{Height=56,Dock=DockStyle.Bottom,Padding=new Padding(14,7,0,2)};
        f.Controls.Add(host);f.Controls.Add(nav);f.Controls.Add(bottom);
        FlowLayoutPanel p=null;
        var titles=new[]{T("Màn hình","Display","显示","表示"),T("Thanh nổi","Dock","浮栏","ドック"),T("Trạng thái","Status","状态","状態"),T("Giờ","Clock","时间","時計"),T("Vị trí","Layout","布局","配置")};
        Action<string> header=t=>{
            var page=new FlowLayoutPanel{Dock=DockStyle.Fill,Padding=new Padding(18,6,8,6),WrapContents=false,FlowDirection=FlowDirection.TopDown};
            page.Visible=nav.Controls.Count==0;p=page;host.Controls.Add(page);
            var h=TextLine(t.Substring(6),455,39);h.ForeColor=Highlight;h.Font=new Font(f.Font.FontFamily,12,FontStyle.Bold);p.Controls.Add(h);
            Tile tab=null;
            tab=(Tile)Btn(titles[nav.Controls.Count],()=>{
                foreach(Control section in host.Controls)section.Visible=section==page;
                page.BringToFront();
                foreach(Tile b in nav.Controls){b.Selected=b==tab;b.Invalidate();}
            },90);
            tab.Selected=nav.Controls.Count==0;nav.Controls.Add(tab);
        };
        Func<string,bool,CheckBox> check=(t,v)=>{
            var c=new ToggleSwitch{Tint=accent,Text=t,Checked=v,Width=460,Height=34,FlatStyle=FlatStyle.Flat,CheckAlign=ContentAlignment.MiddleRight,Cursor=Cursors.Hand};
            p.Controls.Add(c);return c;
        };
        Action<string,Control> row=(t,c)=>{
            var line=new FlowLayoutPanel{Width=462,Height=38,Margin=new Padding(1)};
            line.Controls.Add(TextLine(t,215,26));c.Width=232;c.BackColor=c is FlowLayoutPanel?Color.Transparent:tile;c.ForeColor=fg;line.Controls.Add(c);p.Controls.Add(line);
        };
        Func<string,string[],int,Picker> choose=(label,items,selected)=>{
            var c=new Picker(this,items,selected);row(label,c);return c;
        };
        header("01    "+T("Màn hình","Displays","显示器","ディスプレイ"));
        var ds=Screen.AllScreens;
        var screenChoice=choose(T("Hiển thị thanh","Show dock","显示任务栏","表示先"),
            new[]{T("Tất cả màn hình","All screens","所有屏幕","すべて")}.Concat(ds.Select((s,i)=>(i+1)+"   ·   "+s.Bounds.Width+" × "+s.Bounds.Height+(s.Primary?"   ★":""))).ToArray(),
            opt.all?0:1+Math.Max(0,Array.FindIndex(ds,s=>s.DeviceName==opt.monitor)));
        var local=check(T("Chỉ hiện cửa sổ thuộc từng màn hình","Only show windows on their own screen","仅显示本屏窗口","各画面のウィンドウのみ"),opt.local);
        var replace=check(T("Thay thanh Windows  ·  Ctrl + Alt + F10 để khôi phục","Replace Windows bar  ·  Ctrl + Alt + F10 to restore","替换任务栏  ·  Ctrl + Alt + F10 恢复","置き換え  ·  Ctrl + Alt + F10 で復元"),replaceBar);
        f.VisibleChanged+=(o,e)=>{if(f.Visible)replace.Checked=replaceBar;};
        header("02    Floating Taskbar");
        var limited=check(T("Tối đa 9 cửa sổ, phần còn lại hiện +N","Limit to 9 windows and show +N","最多 9 个窗口和 +N","最大 9 件と +N"),opt.limited);
        var keys=check(T("Win + 0 mở ghim  ·  Win + 1–9 theo màn hình có chuột","Win + 0 pins  ·  Win + 1–9 on pointer screen","Win + 0 固定  ·  Win + 1–9 鼠标所在屏幕","Win + 0 ピン  ·  Win + 1–9 マウスの画面"),opt.shortcuts);
        var size=new Stepper(this,16,48,opt.size);
        row(T("Cỡ icon (px)","Icon size (px)","图标尺寸","アイコンサイズ"),size);
        var light=check(T("Giao diện sáng","Light theme","浅色","ライト"),opt.light);
        var colors=new FlowLayoutPanel{Width=465,Height=40};p.Controls.Add(colors);
        int color=opt.accent;
        for(int n=0;n<accents.Length;n++){
            int index=n;
            var b=(Tile)Btn("",()=>{color=index;foreach(Tile t in colors.Controls){t.Selected=t.Swatch==index;t.Invalidate();}},39);
            b.Swatch=n;b.Selected=n==color;colors.Controls.Add(b);
        }
        header("03    Quick Settings");
        var net=check(T("Biểu tượng mạng","Network icon","网络","ネットワーク"),opt.network);
        var sound=check(T("Biểu tượng âm thanh","Sound icon","声音","サウンド"),opt.audio);
        var battery=check(T("Biểu tượng pin","Battery icon","电池","バッテリー"),opt.battery);
        var pct=check(T("Hiện phần trăm pin nếu có","Battery percentage if available","电池百分比","バッテリー残量"),opt.percent);
        header("04    "+T("Đồng hồ","Clock","时钟","時計"));
        var time=choose(T("Định dạng","Format","格式","形式"),formats.Select(t=>DateTime.Now.ToString(t)).ToArray(),Array.IndexOf(formats,opt.clock));
        var fonts=Fonts();
        var family=choose(T("Phông chữ","Font","字体","フォント"),fonts,Array.IndexOf(fonts,opt.font));
        var fontSize=new Stepper(this,10,20,opt.clockSize);row(T("Cỡ chữ","Text size","字号","文字サイズ"),fontSize);
        string ink=System.Text.RegularExpressions.Regex.IsMatch(opt.ink??"","^#[A-Fa-f0-9]{6}$")?opt.ink:"";
        string pick=T("Chọn màu","Pick color","选择颜色","色を選択");
        var palette=new FlowLayoutPanel{Height=34,Margin=new Padding(3),WrapContents=false};
        Tile tone=null,auto=null;
        Action displayInk=()=>{
            tone.Text=ink==""?pick:ink;
            tone.Chip=ink==""?fg:ColorTranslator.FromHtml(ink);
            auto.Selected=ink=="";
            tone.Invalidate();auto.Invalidate();
        };
        tone=(Tile)Btn(pick,()=>{
            choosingColour=true;
            try{
                var picked=ClockColour(f,tone);
                if(picked.HasValue){ink=HexInk(picked.Value);displayInk();}
            }finally{choosingColour=false;}
        },133);
        auto=(Tile)Btn(T("Tự động","Auto","自动","自動"),()=>{ink="";displayInk();},91);
        tone.Margin=Padding.Empty;auto.Margin=new Padding(7,0,0,0);tone.Height=auto.Height=31;
        palette.Controls.Add(tone);palette.Controls.Add(auto);displayInk();
        row(T("Màu chữ","Text color","文字颜色","文字色"),palette);
        header("05    "+T("Vị trí","Position","位置","位置"));
        p.Controls.Add(TextLine(T("Shift + kéo để di chuyển khối. Kéo ngang để đổi thứ tự. Chuột phải vào app để ghim hoặc nhóm.","Shift + drag a group. Drag horizontally to reorder. Right-click apps to pin or group.","Shift 拖动分组，横向拖动排序。右键固定。","Shift で移動、横ドラッグで並べ替え、右クリックでピン。"),451,54));
        var reset=check(T("Đặt lại vị trí và thứ tự khi áp dụng","Reset positions and order on apply","应用时重置位置","適用時に位置をリセット"),false);
        bottom.Controls.Add(Btn(T("Mở danh sách","Applications","应用","アプリ"),()=>Catalogue(f,false),143));
        bottom.Controls.Add(Btn(T("Tắt thanh","Stop dock","关闭栏","バーを閉じる"),()=>{StopDock();replace.Checked=replaceBar=false;},130));
        var apply=(Tile)Btn(T("Áp dụng và mở","Apply and open","应用并打开","適用して開く"),()=>{
            opt.all=screenChoice.SelectedIndex==0;opt.monitor=opt.all?"":ds[screenChoice.SelectedIndex-1].DeviceName;
            opt.local=local.Checked;replaceBar=replace.Checked;opt.light=light.Checked;opt.shortcuts=keys.Checked;
            opt.accent=accentIndex=color;opt.size=(int)size.Value;opt.limited=limited.Checked;
            opt.network=net.Checked;opt.audio=sound.Checked;opt.battery=battery.Checked;opt.percent=pct.Checked;
            opt.clock=formats[time.SelectedIndex];opt.font=family.Text;opt.clockSize=(int)fontSize.Value;opt.ink=ink;
            if(reset.Checked){opt.positions.Clear();opt.order.Clear();opt.pinIndex=0;opt.buttons=new Options().buttons;reset.Checked=false;}
            Save();TryStart();
        },186);apply.Selected=true;bottom.Controls.Add(apply);
        host.Controls[0].BringToFront();f.AcceptButton=apply;
        if(smoke){f.StartPosition=FormStartPosition.Manual;f.Location=new Point(-30000,0);}
        f.Show();Chrome(f);f.Activate();
    }
    void ClosePopup(){if(popup!=null&&!popup.IsDisposed)popup.Close();popup=null;}
    Utility Popup(string id,Form anchor,int w,int h){
        if(popup!=null&&popupId==id){ClosePopup();return null;}
        ClosePopup();popupId=id;
        var area=Screen.FromControl(anchor).WorkingArea;
        var f=popup=new Utility{BackColor=bg,ForeColor=fg,Font=new Font("Segoe UI",10),FormBorderStyle=FormBorderStyle.None,ShowInTaskbar=false,TopMost=true,StartPosition=FormStartPosition.Manual,KeyPreview=true};
        f.ClientSize=new Size(Math.Min(w,area.Width),Math.Min(h,area.Height-24));
        StylePanel(f);f.Location=Anchor(anchor,f.Width,f.Height);
        f.Deactivate+=(o,e)=>Post(()=>{if(f==popup&&!f.ContainsFocus&&f.Enabled&&Form.ActiveForm!=f)ClosePopup();});
        f.FormClosed+=(o,e)=>{if(f==popup)popup=null;};
        f.KeyDown+=(o,e)=>{if(e.KeyCode==Keys.Escape)ClosePopup();};
        var timer=new Timer{Interval=15};int target=f.Top;int dy=anchor.Top>=target?12:-12;
        f.Top+=dy;f.Opacity=.25;
        timer.Tick+=(o,e)=>{if(f.IsDisposed){timer.Dispose();return;}dy=(int)(dy*.68);f.Top=target+dy;f.Opacity=Math.Min(.81,f.Opacity+.14);if(dy==0&&f.Opacity>=.809)timer.Stop();};
        f.Disposed+=(o,e)=>timer.Dispose();timer.Start();
        return f;
    }
    void Reveal(Utility f){
        if(smoke){f.Left=-30000;f.Passive=true;}
        f.Show();Chrome(f);int round=2;DwmSetWindowAttribute(f.Handle,33,ref round,4);f.Activate();
    }
    string StatusIcons(){
        string net="";
        if(opt.network){
            try{
                var profile=global::Windows.Networking.Connectivity.NetworkInformation.GetInternetConnectionProfile();
                net=profile==null?"\uE8CD":profile.IsWlanConnectionProfile?"\uE701":"\uE839";
            }catch{net=NetworkInterface.GetIsNetworkAvailable()?"\uE774":"\uE8CD";}
        }
        string s=net+(opt.audio?"\uE767":"");
        return s.Length==0&&!(opt.battery&&HasBattery())?"\uE91B":s;
    }
    void DrawBattery(Graphics g,Rectangle r,Color ink,bool percent){
        var p=SystemInformation.PowerStatus;
        bool charging=PluggedIn(p);
        float level=Math.Max(0,Math.Min(1,p.BatteryLifePercent));
        float scale=r.Height/21f;
        var inner=Rectangle.Inflate(r,-2,-2);
        using(var body=Round(r,Math.Max(3,r.Height/4)))
        using(var pen=new Pen(ink,1.4f*scale))
        using(var cap=new SolidBrush(ink)){
            g.DrawPath(pen,body);
            g.FillRectangle(cap,r.Right+2*scale,r.Y+r.Height*.32f,2*scale,r.Height*.36f);
        }
        var state=g.Save();
        using(var path=Round(inner,Math.Max(2,r.Height/5)))g.SetClip(path,CombineMode.Intersect);
        using(var tint=new SolidBrush(Color.FromArgb(150,bg)))g.FillRectangle(tint,inner);
        using(var fill=new SolidBrush(Color.FromArgb(100,charging?Color.SeaGreen:level<.2?Color.OrangeRed:accent)))g.FillRectangle(fill,inner.X,inner.Y,inner.Width*level,inner.Height);
        g.Restore(state);
        if(charging){
            int gap=percent?(int)Math.Round(13*scale):0;
            float x=percent?inner.Left+6*scale:r.Left+r.Width*.5f,y=r.Top+r.Height*.5f;
            var bolt=new[]{new PointF(x+2*scale,y-8*scale),new PointF(x-5*scale,y+scale),
                new PointF(x-scale,y+scale),new PointF(x-2*scale,y+8*scale),
                new PointF(x+5*scale,y-scale),new PointF(x+scale,y-scale)};
            using(var outline=new Pen(Color.FromArgb(150,bg),1.3f*scale){LineJoin=LineJoin.Round})
            using(var fill=new SolidBrush(opt.light?Rgb(0x006534):Rgb(0x77ffae))){
                g.DrawPolygon(outline,bolt);g.FillPolygon(fill,bolt);
            }
            r.X+=gap;r.Width-=gap;
        }
        if(percent)Caption(g,level.ToString("0%"),r,r.Height*.56f,ink,true,StringAlignment.Center);
    }
    bool HasBattery(){var p=SystemInformation.PowerStatus;return p.BatteryChargeStatus!=BatteryChargeStatus.NoSystemBattery&&p.BatteryLifePercent>=0&&p.BatteryLifePercent<=1;}
    static bool Charging(PowerStatus p){return p.BatteryChargeStatus!=BatteryChargeStatus.Unknown&&(p.BatteryChargeStatus&BatteryChargeStatus.Charging)!=0;}
    static bool PluggedIn(PowerStatus p){return p.PowerLineStatus==PowerLineStatus.Online||Charging(p);}
    // This is the redraw key, even if the user hides the percentage.
    string BatteryKey(){
        if(!opt.battery||!HasBattery())return "";
        var p=SystemInformation.PowerStatus;
        return p.BatteryLifePercent.ToString("0%")+(PluggedIn(p)?"+":"");
    }
    string BatteryText(){return HasBattery()?SystemInformation.PowerStatus.BatteryLifePercent.ToString("0%"):"";}
    void Choose(string id,Form anchor,List<KeyValuePair<IntPtr,string>> more){
        switch(id){
            case "settings":if(settings!=null&&settings.Visible)settings.Hide();else ShowSettings(anchor);break;
            case "pins":ExpandPins(anchor);break;case "start":Catalogue(anchor,false);break;
            case "quick":StatusPanel(anchor);break;
            case "clock":Calendar(anchor);break;
            case "tray":OpenTray(anchor);break;
            case "monitor":MonitorPanel(anchor);break;
            case "more":WindowList(anchor,more);break;
        }
    }
    void WindowList(Form anchor,List<KeyValuePair<IntPtr,string>> windows,int? clickX=null){
        var items=windows.ToArray();
        int page=0,pages=Math.Max(1,(items.Length+19)/20);
        var icons=new Dictionary<IntPtr,Image>();
        var next=new Rectangle(218,10,65,32);
        Func<int,Rectangle> cell=i=>new Rectangle(19+53*(i%5),48+52*(i/5),46,46);
        Flyout(anchor,clickX.HasValue?"tray":"more",296,82+52*Math.Max(1,Math.Min(4,(items.Length+4)/5)),(g,mouse)=>{
            Caption(g,T("Đang mở","Open apps","运行中","実行中")+"   ·   "+items.Length,new Rectangle(20,10,192,32),15,fg,true);
            if(pages>1)Caption(g,(page+1)+" / "+pages+"  ›",next,14,Highlight,true,StringAlignment.Center);
            int n=0;
            foreach(var item in items.Skip(page*20).Take(20)){
                var r=cell(n++);
                if(r.Contains(mouse)){
                    Surface(g,r,23,Color.FromArgb(85,accent),Color.FromArgb(35,fg));
                    Caption(g,item.Value,new Rectangle(18,r.Bottom+4+(Math.Min(3,(items.Length-1)/5)-(n-1)/5)*52,260,24),12,fg,false,StringAlignment.Center);
                }
                Image img;
                if(!icons.TryGetValue(item.Key,out img))icons[item.Key]=img=smoke?SampleIcon(n):WindowIcon(item.Key);
                g.DrawImage(img,r.X+9,r.Y+9,28,28);
            }
        },pt=>{
            if(next.Contains(pt)){page=(page+1)%pages;return;}
            for(int i=0;i<20&&page*20+i<items.Length;i++)if(cell(i).Contains(pt)){
                var handle=items[page*20+i].Key;ClosePopup();if(!smoke)FocusWindow(handle);return;
            }
        },null,0,clickX);
        if(popup!=null)popup.FormClosed+=(o,e)=>{foreach(var img in icons.Values)img.Dispose();};
    }

    int trayRequest,trayBusy;
    [DllImport("user32.dll")]static extern bool AllowSetForegroundWindow(uint process);
    sealed class TrayEntry{
        const int ElectronNotify=0x8001;
        public string path;
        public Bitmap sprite;
        public IntPtr window;
        public uint pid;
        public TrayId notification;
        public uint hostPid;
        public bool MatchesHost(){
            uint current;Area bounds;
            return hostPid!=0&&notification.window!=IntPtr.Zero&&
                GetWindowThreadProcessId(notification.window,out current)!=0&&current==hostPid&&
                Shell_NotifyIconGetRect(ref notification,out bounds)>=0;
        }
        public int Callback(){
            if(smoke||!MatchesHost())return 0;
            var name=new StringBuilder(128);
            GetClassName(notification.window,name,name.Capacity);
            string cls=name.ToString();
            if(cls=="tray_icon_app")return 6002;
            if(cls=="Electron_NotifyIconHostWindow")return ElectronNotify;
            if(cls.StartsWith("WindowsForms10.Window.",StringComparison.Ordinal)&&
                String.Equals(Path.GetFileName(path),"iisexpresstray.exe",StringComparison.OrdinalIgnoreCase))return 0x800;
            return 0;
        }
        public bool NotifyClick(bool right){
            int callback=Callback();
            if(callback==0)return false;
            // Electron handles button DOWN, unlike NotifyIcon's button UP.
            if(callback==ElectronNotify&&!right)return false;
            if(right)AllowSetForegroundWindow(hostPid);
            int mouse=callback==ElectronNotify?0x204:right?0x205:0x202;
            return PostMessage(notification.window,callback,new IntPtr((long)notification.uid),new IntPtr(mouse));
        }
    }
    [StructLayout(LayoutKind.Sequential)]
    struct TrayId{public int size;public IntPtr window;public uint uid;public Guid guid;}
    [DllImport("shell32.dll")]static extern int Shell_NotifyIconGetRect(ref TrayId id,out Area area);
    [DllImport("shell32.dll")]static extern int SHGetKnownFolderPath(ref Guid folder,uint flags,IntPtr token,out IntPtr path);
    static string TrayPath(string value){
        if(String.IsNullOrWhiteSpace(value))return null;
        if(value.StartsWith("{")){
            int end=value.IndexOf('}');
            Guid id;
            if(end<0||!Guid.TryParse(value.Substring(0,end+1),out id))return null;
            IntPtr path;
            if(SHGetKnownFolderPath(ref id,0x4000,IntPtr.Zero,out path)!=0)return null;
            try{value=Marshal.PtrToStringUni(path)+value.Substring(end+1);}
            finally{Marshal.FreeCoTaskMem(path);}
        }
        if(value.Length<4||value[1]!=':'||value[2]!='\\'||!value.EndsWith(".exe",StringComparison.OrdinalIgnoreCase))return null;
        return Path.GetFullPath(value);
    }
    static Bitmap TrayPng(byte[] bytes){
        if(bytes==null||bytes.Length<32||bytes.Length>524288||bytes[0]!=137||bytes[1]!=80||bytes[2]!=78||bytes[3]!=71)return null;
        for(int i=16;i<=20;i+=4)if(bytes[i]!=0||bytes[i+1]!=0||bytes[i+2]!=0||bytes[i+3]<8)return null;
        using(var stream=new MemoryStream(bytes,false))
        using(var image=new Bitmap(stream))return image.Clone(new Rectangle(0,0,image.Width,image.Height),PixelFormat.Format32bppPArgb);
    }
    static List<TrayEntry> LiveTray(){
        var result=new List<TrayEntry>();
        using(var root=Microsoft.Win32.Registry.CurrentUser.OpenSubKey(@"Control Panel\NotifyIconSettings")){
            if(root==null)return result;
            var handles=new Dictionary<uint,List<IntPtr>>();
            Action<IntPtr> record=h=>{
                uint pid;GetWindowThreadProcessId(h,out pid);
                if(!handles.ContainsKey(pid))handles[pid]=new List<IntPtr>();
                handles[pid].Add(h);
            };
            EnumWindows((h,l)=>{record(h);return true;},IntPtr.Zero);
            IntPtr msg=IntPtr.Zero;
            for(int i=0;i<4096;i++){
                msg=FindWindowEx(new IntPtr(-3),msg,null,null);if(msg==IntPtr.Zero)break;record(msg);
            }
            var keys=root.GetSubKeyNames();
            var knownApps=new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            foreach(var key in keys)try{
                using(var reg=root.OpenSubKey(key)){
                    if(reg!=null)knownApps.Add(Path.GetFileNameWithoutExtension(reg.GetValue("ExecutablePath") as string));
                }
            }catch(Exception){}
            var paths=new Dictionary<string,List<uint>>(StringComparer.OrdinalIgnoreCase);
            foreach(uint pid in handles.Keys)try{
                using(var p=Process.GetProcessById((int)pid)){
                    if(!knownApps.Contains(p.ProcessName))continue;
                    string path=p.MainModule.FileName;
                    if(!paths.ContainsKey(path))paths[path]=new List<uint>();
                    paths[path].Add(pid);
                }
            }catch(Exception){}
            var windows=Windows();
            foreach(var key in keys)try{
                using(var reg=root.OpenSubKey(key)){
                    if(reg==null||Convert.ToInt32(reg.GetValue("IsPromoted",0))!=0)continue;
                    string path=TrayPath(reg.GetValue("ExecutablePath") as string);
                    if(path==null||!paths.ContainsKey(path))continue;
                    var id=new TrayId{size=Marshal.SizeOf(typeof(TrayId))};
                    var guid=reg.GetValue("IconGuid");
                    if(guid is byte[])id.guid=new Guid((byte[])guid);
                    else Guid.TryParse(guid as string,out id.guid);
                    Area rect;
                    if(id.guid!=Guid.Empty){
                        if(Shell_NotifyIconGetRect(ref id,out rect)<0)continue;
                    }else{
                        object uid=reg.GetValue("UID");if(!(uid is int))continue;
                        id.uid=unchecked((uint)(int)uid);
                        bool found=false;
                        foreach(var pid in paths[path]){
                            foreach(var h in handles[pid]){
                                id.window=h;
                                if(Shell_NotifyIconGetRect(ref id,out rect)>=0){found=true;break;}
                            }
                            if(found)break;
                        }
                        if(!found)continue;
                    }
                    var icon=TrayPng(reg.GetValue("IconSnapshot") as byte[]);if(icon==null)continue;
                    var entry=new TrayEntry{path=path,sprite=icon,notification=id};
                    if(id.window!=IntPtr.Zero)GetWindowThreadProcessId(id.window,out entry.hostPid);
                    foreach(var pair in windows){
                        uint owner;GetWindowThreadProcessId(pair.Key,out owner);
                        if((entry.hostPid==0||owner==entry.hostPid)&&paths[path].Contains(owner)){entry.window=pair.Key;entry.pid=owner;break;}
                    }
                    result.Add(entry);
                }
            }catch(Exception){}
        }
        return result;
    }
    static InvokePattern OverflowToggle(IntPtr task){
        var bridge=FindWindowEx(task,IntPtr.Zero,"Windows.UI.Composition.DesktopWindowContentBridge",null);
        var root=AutomationElement.FromHandle(bridge==IntPtr.Zero?task:bridge);
        var items=root.FindAll(TreeScope.Descendants,new PropertyCondition(AutomationElement.ClassNameProperty,"SystemTray.NormalButton"));
        foreach(AutomationElement item in items){
            string name=item.Current.Name.ToLowerInvariant();
            if(new[]{"hidden icons","biểu tượng ẩn","biểu tượng bị ẩn","隐藏的图标","非表示のアイコン","隠れているインジケーター"}.Any(s=>name.Contains(s)))
                return item.GetCurrentPattern(InvokePattern.Pattern) as InvokePattern;
        }
        return null;
    }

    void NativeTray(){
        ClosePopup();
        if(smoke)return;
        Task.Run(()=>{
            try{
                var bar=FindWindow("Shell_TrayWnd",null);
                if(!ExplorerBar(bar))return;
                var button=OverflowToggle(bar);
                if(button!=null)button.Invoke();
            }catch(Exception){}
        });
    }
    void TrayCommands(Form host,Rectangle icon,TrayEntry item){
        string name=Path.GetFileNameWithoutExtension(item.path);
        var commands=new List<Tuple<string,Action>>();
        if(item.hostPid==GetCurrentProcessId()&&tray!=null&&item.MatchesHost()){
            // Use the application's own menu items. Do not keep a second command list.
            foreach(var menuItem in tray.ContextMenuStrip.Items.OfType<ToolStripMenuItem>()){
                if(!menuItem.Available||!menuItem.Enabled)continue;
                var action=menuItem;
                commands.Add(Tuple.Create(menuItem.Text,(Action)(()=>{if(!action.IsDisposed&&action.Enabled)action.PerformClick();})));
            }
        }else if(item.NotifyClick(true)){
            // A posted message does not imply a menu opened. Offer the
            // shell fallback only if focus stayed here after dispatch.
            WaitForTrayMenu(host,icon,item);return;
        }
        DrawTrayCommands(host,icon,name,commands);
    }
    async void WaitForTrayMenu(Form host,Rectangle icon,TrayEntry item){
        await Task.Delay(750);
        if(host!=popup||host.IsDisposed||trayOptions!=null||GetForegroundWindow()!=host.Handle)return;
        DrawTrayCommands(host,icon,Path.GetFileNameWithoutExtension(item.path),new List<Tuple<string,Action>>());
    }
    void DrawTrayCommands(Form host,Rectangle icon,string name,List<Tuple<string,Action>> commands){
        bool nativeOnly=commands.Count==0;
        if(nativeOnly)commands.Add(Tuple.Create(T("Mở khay Windows","Open Windows tray","打开系统托盘","Windows トレイを開く")+"   ↗",(Action)NativeTray));
        int w=236,top=nativeOnly?69:43;
        Func<int,Rectangle> line=i=>new Rectangle(9,top+i*36,w-18,35);
        Flyout(host,"tray-options",w,top+10+commands.Count*36,(g,mouse)=>{
            Caption(g,name,new Rectangle(18,6,w-36,34),14,Highlight,true);
            if(nativeOnly)Caption(g,T("Menu riêng trong khay hệ thống","Menu in the system tray","在系统托盘中打开菜单","システム トレイのメニュー"),new Rectangle(18,34,w-36,24),12,fg);
            using(var pen=new Pen(Color.FromArgb(50,fg)))g.DrawLine(pen,17,top-3,w-17,top-3);
            for(int i=0;i<commands.Count;i++){
                var r=line(i);
                if(r.Contains(mouse))Surface(g,r,12,Color.FromArgb(94,accent),Color.FromArgb(30,fg));
                Caption(g,commands[i].Item1,new Rectangle(18,r.Y,w-36,r.Height),13,fg);
            }
        },pt=>{
            for(int i=0;i<commands.Count;i++)if(line(i).Contains(pt)){
                var action=commands[i].Item2;
                ClosePopup();Post(action);return;
            }
        },null,0,beside:icon);
    }
    void TrayGrid(Form anchor,int x,List<TrayEntry> items){
        int cols=5,w=230,h=((items.Count+cols-1)/cols)*42+50;
        if(items.Count==0)h+=42;
        Func<int,Rectangle> slot=i=>new Rectangle(11+42*(i%cols),11+42*(i/cols),40,40);
        var system=new Rectangle(12,h-37,w-24,27);
        Action<Point,bool> select=(pt,context)=>{
            if(system.Contains(pt)){NativeTray();return;}
            for(int i=0;i<items.Count;i++)if(slot(i).Contains(pt)){
                var item=items[i];uint pid;
                bool live=item.window!=IntPtr.Zero&&GetWindowThreadProcessId(item.window,out pid)!=0&&pid==item.pid;
                var host=popup;
                if(host==null||host.IsDisposed)return;
                if(!context){
                    if(item.hostPid==GetCurrentProcessId()&&tray!=null&&item.MatchesHost()){ClosePopup();ShowSettings();return;}
                    if(live){ClosePopup();FocusWindow(item.window);return;}
                    if(item.Callback()==6002&&item.NotifyClick(false)){ClosePopup();return;}
                }
                var cell=slot(i);
                var icon=host.RectangleToScreen(new Rectangle(cell.X*host.Width/w,cell.Y*host.Height/h,
                    cell.Width*host.Width/w,cell.Height*host.Height/h));
                TrayCommands(host,icon,item);
                return;
            }
        };
        Flyout(anchor,"tray",w,h,(g,mouse)=>{
            if(items.Count==0)Caption(g,T("Chưa có biểu tượng","No icons available","暂无图标","アイコンなし"),new Rectangle(10,8,w-20,40),12,fg,false,StringAlignment.Center);
            if(system.Contains(mouse))Surface(g,system,13,Color.FromArgb(86,accent),Color.FromArgb(22,fg));
            Caption(g,T("Khay Windows","Windows tray","系统托盘","Windows トレイ")+"   ↗",system,12,Highlight,false,StringAlignment.Center);
            float scale;using(var matrix=g.Transform)scale=matrix.Elements[0];
            for(int i=0;i<items.Count;i++){
                var rect=slot(i);var icon=items[i].sprite;
                if(rect.Contains(mouse))Surface(g,rect,20,Color.FromArgb(98,accent),Color.FromArgb(25,fg));
                var state=g.Save();g.ResetTransform();
                int side=Math.Max(1,(int)Math.Round(16*scale));
                var dest=new Rectangle((int)Math.Round((rect.X+20)*scale-side*.5),(int)Math.Round((rect.Y+20)*scale-side*.5),side,side);
                if(side==icon.Width&&side==icon.Height)g.DrawImageUnscaled(icon,dest.Location);
                else{g.InterpolationMode=InterpolationMode.HighQualityBicubic;g.PixelOffsetMode=PixelOffsetMode.Half;g.DrawImage(icon,dest);}
                g.Restore(state);
            }
        },pt=>select(pt,false),null,0,x);
        var grid=popup;
        if(grid==null){foreach(var item in items)item.sprite.Dispose();return;}
        grid.MouseClick+=(sender,e)=>{
            if(e.Button==MouseButtons.Right)select(new Point(e.X*w/grid.Width,e.Y*h/grid.Height),true);
        };
        grid.Disposed+=(o,e)=>{foreach(var item in items)item.sprite.Dispose();};
    }
    async void OpenTray(Form anchor){
        if(popup!=null&&popupId=="tray"){ClosePopup();return;}
        if(trayBusy!=0||smoke)return;
        ClosePopup();int x=Cursor.Position.X,request=++trayRequest;trayBusy=1;
        List<TrayEntry> items;
        try{items=await Task.Run(()=>LiveTray());}
        catch(Exception){items=new List<TrayEntry>();}
        finally{trayBusy=0;}
        if(!running||anchor.IsDisposed||popup!=null||request!=trayRequest){foreach(var item in items)item.sprite.Dispose();return;}
        TrayGrid(anchor,x,items);
    }
    void MonitorPanel(Form anchor){
        long idle=0,kernel=0,user=0;
        double cpu=-1,ram=-1;
        string usage="";
        var history=new Queue<float>();
        var disks=new List<Tuple<string,string,double>>();
        int page=0;
        Func<double,double,string> space=(used,total)=>String.Format("{0:0.0} / {1:0.0} GiB",used/1073741824.0,total/1073741824.0);
        Action sample=()=>{
            long i,k,u;
            if(GetSystemTimes(out i,out k,out u)){
                long total=k-kernel+u-user;
                if(kernel!=0&&total>0){
                    cpu=Math.Min(100,Math.Max(0,100.0*(total-i+idle)/total));
                    history.Enqueue((float)cpu);if(history.Count>35)history.Dequeue();
                }
                idle=i;kernel=k;user=u;
            }
            var mem=new Memory{length=64};
            if(GlobalMemoryStatusEx(ref mem)){ram=mem.load;usage=space(mem.total-mem.free,mem.total);}
        };
        foreach(var drive in DriveInfo.GetDrives().Where(d=>d.DriveType==DriveType.Fixed)){
            try{if(drive.IsReady){
                var total=drive.TotalSize;var used=total-drive.TotalFreeSpace;
                if(total>0)disks.Add(Tuple.Create(drive.Name,space(used,total),100.0*used/total));
            }}catch(IOException){}catch(UnauthorizedAccessException){}
        }
        sample();
        var more=new Rectangle(270,13,63,32);
        Flyout(anchor,"monitor",356,205+Math.Min(5,disks.Count)*52,(g,mouse)=>{
            Caption(g,T("Hiệu năng","Performance","性能","パフォーマンス"),new Rectangle(21,12,234,34),18,fg,true);
            if(disks.Count>5)Caption(g,(page+1)+" / "+((disks.Count+4)/5)+"  ›",more,14,Highlight,true,StringAlignment.Center);
            else using(var dot=new SolidBrush(Highlight))g.FillEllipse(dot,320,25,8,8);
            for(int i=0;i<2;i++){
                int x=17+i*165;
                Surface(g,new Rectangle(x,55,157,126),18,Color.FromArgb(42,accent),Color.FromArgb(16,fg));
                Caption(g,i==0?"CPU":"RAM",new Rectangle(x+13,64,125,24),13,Highlight,true);
                var value=i==0?cpu:ram;
                Caption(g,value<0?"…":value.ToString("0")+"%",new Rectangle(x+12,86,132,38),27,fg,true);
                if(i==1)Caption(g,usage,new Rectangle(x+13,126,135,23),12,fg);
                if(i==0&&history.Count>1){
                    var line=history.Select((v,j)=>new PointF(x+15+126f*j/(history.Count-1),161-v*.33f)).ToArray();
                    using(var pen=new Pen(Highlight,2){LineJoin=LineJoin.Round})g.DrawLines(pen,line);
                }else Meter(g,x+14,157,127,value);
            }
            int y=190;
            foreach(var drive in disks.Skip(page*5).Take(5)){
                Caption(g,drive.Item1,new Rectangle(22,y,61,30),14,fg,true);
                Caption(g,drive.Item2,new Rectangle(84,y,180,30),13,fg,false,StringAlignment.Far);
                Caption(g,drive.Item3.ToString("0")+"%",new Rectangle(269,y,63,30),13,Highlight,true,StringAlignment.Far);
                Meter(g,24,y+33,308,drive.Item3);y+=52;
            }
        },disks.Count>5?(Action<Point>)(pt=>{if(more.Contains(pt))page=(page+1)%((disks.Count+4)/5);}):null,sample,800);
    }
    void Meter(Graphics g,int x,int y,int width,double percent,bool warn=true){
        using(var track=new Pen(Color.FromArgb(38,fg),6){StartCap=LineCap.Round,EndCap=LineCap.Round})
        using(var bar=new Pen(warn&&percent>=90?Color.Salmon:Highlight,6){StartCap=LineCap.Round,EndCap=LineCap.Round}){
            g.DrawLine(track,x,y,x+width,y);
            if(percent>0)g.DrawLine(bar,x,y,x+(float)(width*percent/100),y);
        }
    }
    class AppEntry {
        public string id,title,path,exe;
        public bool packaged;
    }
    List<AppEntry> apps=new List<AppEntry>();
    bool scanning;
    Action refreshMenu;
    void StartCatalogue(){
        if(scanning||smoke)return;scanning=true;
        var worker=new System.Threading.Thread(new System.Threading.ThreadStart(()=>{
            var found=new List<AppEntry>();
            try{
                dynamic shell=Activator.CreateInstance(Type.GetTypeFromProgID("Shell.Application"));
                dynamic folder=shell.NameSpace("shell:AppsFolder");
                foreach(dynamic entry in folder.Items()){
                    try{
                        string title=entry.Name,id=entry.Path;
                        if(String.IsNullOrWhiteSpace(id)||String.IsNullOrWhiteSpace(title))continue;
                        bool packed=!Path.IsPathRooted(id);
                        string exe=null;
                        try{exe=entry.ExtendedProperty("System.Link.TargetParsingPath") as string;}catch(Exception){}
                        found.Add(new AppEntry{id=id,title=title,path=packed?"shell:AppsFolder\\"+id:id,packaged=packed,exe=exe});
                    }catch(Exception){}finally{Marshal.ReleaseComObject(entry);}
                }
                Marshal.ReleaseComObject(folder);Marshal.ReleaseComObject(shell);
            }catch(Exception){}
            try{
                foreach(var path in Shortcuts()){
                    var title=Path.GetFileNameWithoutExtension(path);
                    if(!found.Any(a=>a.title.Equals(title,StringComparison.OrdinalIgnoreCase)))found.Add(new AppEntry{id=path,title=title,path=path});
                }
            }catch(Exception){}
            var data=found.GroupBy(a=>a.id).Select(g=>g.First()).OrderBy(a=>a.title).ToList();
            Post(()=>{
                foreach(var path in opt.pins.Where(v=>Path.IsPathRooted(v)&&v.EndsWith(".exe",StringComparison.OrdinalIgnoreCase)&&!v.StartsWith(@"\\")&&!data.Any(a=>a.id==v)&&File.Exists(v)))
                    data.Add(new AppEntry{path=path,exe=path,id=path,title=Path.GetFileNameWithoutExtension(path)});
                apps=data;scanning=false;if(refreshMenu!=null)refreshMenu();});
        }));
        worker.IsBackground=true;worker.SetApartmentState(System.Threading.ApartmentState.STA);worker.Start();
    }
    static void Recent(List<string> recent,string id){
        recent.Remove(id);recent.Insert(0,id);if(recent.Count>10)recent.RemoveRange(10,recent.Count-10);
    }
    void Launch(AppEntry a){
        ClosePopup();
        try{
            if(a.packaged){
                if(a.id.Contains("\""))return;
                Process.Start("explorer.exe","\""+a.path+"\"");
            }else Process.Start(new ProcessStartInfo(a.path){UseShellExecute=true});
            Recent(opt.recent,a.id);Save();
        }catch(Exception e){MessageBox.Show(e.Message,"Desktop");}
    }
    static void Toggle(List<string> list,string key){if(!list.Remove(key))list.Add(key);}
    void ToggleApp(List<string> collection,AppEntry a){
        Toggle(collection,a.id);Save();if(refreshMenu!=null)refreshMenu();
    }
    void EditFolder(Folder group,string add){
        using(var f=new Form{Text=T("Nhóm ứng dụng","App group","应用分组","アプリグループ"),BackColor=bg,ForeColor=fg,
            FormBorderStyle=FormBorderStyle.FixedToolWindow,StartPosition=FormStartPosition.CenterParent,ClientSize=new Size(414,156),ShowInTaskbar=false,TopMost=true}){
            var name=new TextBox{Text=group.name??"",Left=14,Top=16,Width=386,Font=new Font("Segoe UI",11),MaxLength=36};
            f.Controls.Add(name);int color=group.color;
            var colors=new FlowLayoutPanel{Left=12,Top=53,Width=398,Height=43};f.Controls.Add(colors);
            for(int n=0;n<accents.Length;n++){
                int i=n;
                var b=(Tile)Btn("",()=>{color=i;foreach(Tile t in colors.Controls){t.Selected=t.Swatch==color;t.Invalidate();}},33);
                b.Swatch=i;b.Selected=i==color;colors.Controls.Add(b);
            }
            var save=Btn(T("Lưu","Save","保存","保存"),()=>{if(name.Text.Trim().Length>0)f.DialogResult=DialogResult.OK;});
            save.Location=new Point(290,102);f.Controls.Add(save);f.AcceptButton=save;
            if(f.ShowDialog(popup)!=DialogResult.OK)return;
            group.color=color;group.name=name.Text.Trim();
            if(add!=null){group.apps.Add(add);opt.folders.Add(group);}
            Save();if(refreshMenu!=null)refreshMenu();
        }
    }
    AppEntry Identify(IntPtr h,string name){
        string exe=null;
        try{uint pid;GetWindowThreadProcessId(h,out pid);using(var p=Process.GetProcessById((int)pid))exe=p.MainModule.FileName;}catch(Exception){}
        return (exe==null?null:apps.FirstOrDefault(x=>String.Equals(x.id,exe,StringComparison.OrdinalIgnoreCase)||String.Equals(x.exe,exe,StringComparison.OrdinalIgnoreCase)))??
            apps.FirstOrDefault(x=>String.Equals(x.title,name,StringComparison.OrdinalIgnoreCase));
    }
    void AppMenu(AppEntry a,Control button){
        var menu=new ContextMenuStrip{BackColor=tile,ForeColor=fg};
        menu.Items.Add((opt.stars.Contains(a.id)?"✓  ":"☆  ")+T("Yêu thích","Favorites","收藏","お気に入り"),null,(o,e)=>ToggleApp(opt.stars,a));
        menu.Items.Add((opt.pins.Contains(a.id)?"✓  ":"+  ")+"App Default   ·   Win + 0",null,(o,e)=>ToggleApp(opt.pins,a));
        menu.Items.Add(new ToolStripSeparator());
        foreach(var group in opt.folders)menu.Items.Add((group.apps.Contains(a.id)?"✓  ":"+  ")+group.name,null,(o,e)=>ToggleApp(group.apps,a));
        menu.Items.Add("+  "+T("Tạo nhóm","New group","新建分组","グループを作成"),null,(o,e)=>EditFolder(new Folder{color=2},a.id));
        ShowOptions(menu,button,button.PointToClient(Cursor.Position),false);
    }
    [DllImport("user32.dll")]static extern bool PostMessage(IntPtr h,int msg,IntPtr w,IntPtr l);

    [ComImport,Guid("886D8EEB-8CF2-4446-8D02-CDBA1DBDCF99"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface WindowProperties{
        void GetCount(out uint count);
        void GetAt(uint index,IntPtr key);
        void GetValue(ref PropertyKey key,out AppValue value);
    }
    [StructLayout(LayoutKind.Sequential,Pack=4)]
    struct PropertyKey{public Guid fmt;public uint index;}
    [StructLayout(LayoutKind.Explicit,Size=24)]
    struct AppValue{[FieldOffset(0)]public ushort kind;[FieldOffset(8)]public IntPtr ptr;}
    [DllImport("shell32.dll")]static extern int SHGetPropertyStoreForWindow(IntPtr window,ref Guid iid,out WindowProperties properties);
    [DllImport("ole32.dll")]static extern int PropVariantClear(ref AppValue value);
    static string WindowId(IntPtr window){
        WindowProperties store=null;
        var key=new PropertyKey{fmt=new Guid("9F4C2855-9F79-4B39-A8D0-E1D42DE1D5F3"),index=5};
        var iid=typeof(WindowProperties).GUID;
        AppValue v=new AppValue();
        try{
            if(SHGetPropertyStoreForWindow(window,ref iid,out store)!=0)return null;
            store.GetValue(ref key,out v);
            return v.kind==31?Marshal.PtrToStringUni(v.ptr):null;
        }catch(COMException){return null;}
        finally{PropVariantClear(ref v);if(store!=null)Marshal.ReleaseComObject(store);}
    }
    // Read only the selected window's Jump List. Never open the shell flyout,
    // scrape pixels, or execute the command line stored in a shortcut.
    sealed class JumpRow{
        public Bitmap icon;
        public string section,title,id,project;
        public bool Matches(JumpRow other){return section==other.section&&title==other.title&&id==other.id;}
    }
    [ComImport,Guid("3C594F9F-9F30-47A1-979A-C9E83D3D0A06"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface DocumentLists{
        void SetAppID([MarshalAs(UnmanagedType.LPWStr)]string appId);
        void GetList(uint type,uint max,ref Guid iid,out JumpArray array);
    }
    [ComImport,Guid("92CA9DCD-5622-4BBA-A805-5E9F541BD8C9"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface JumpArray{
        void GetCount(out uint count);
        void GetAt(uint index,ref Guid iid,[MarshalAs(UnmanagedType.IUnknown)]out object item);
    }
    [ComImport,Guid("43826D1E-E718-42EE-BC55-A1E261C37BFE"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface DocumentItem{
        void Bind();void Parent();
        void GetDisplayName(uint name,[MarshalAs(UnmanagedType.LPWStr)]out string path);
    }
    [ComImport,Guid("000214F9-0000-0000-C000-000000000046"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface JumpLink{
        void GetPath([Out,MarshalAs(UnmanagedType.LPWStr)]StringBuilder value,int len,IntPtr data,uint flags);
        void Id();void SetId();void Description();void SetDescription();void Dir();void SetDir();
        void Arguments([Out,MarshalAs(UnmanagedType.LPWStr)]StringBuilder value,int len);
        void SetArgs();void Key();void SetKey();void Mode();void SetMode();
        void GetIcon([Out,MarshalAs(UnmanagedType.LPWStr)]StringBuilder value,int len,out int index);
    }
    [ComImport,Guid("00000109-0000-0000-C000-000000000046"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface PersistJump{
        void Class();void Dirty();void Load(System.Runtime.InteropServices.ComTypes.IStream stream);
    }
    [DllImport("shlwapi.dll")]
    [return:MarshalAs(UnmanagedType.Interface)]
    static extern System.Runtime.InteropServices.ComTypes.IStream SHCreateMemStream(byte[] bytes,uint size);
    [DllImport("shell32.dll",CharSet=CharSet.Unicode,ExactSpelling=true)]
    static extern IntPtr CommandLineToArgvW(string line,out int count);
    [DllImport("kernel32.dll")]static extern IntPtr LocalFree(IntPtr ptr);
    static string JumpFileName(string id){
        ulong crc=ulong.MaxValue;
        foreach(byte b in Encoding.Unicode.GetBytes(id.ToUpperInvariant())){
            crc^=b;
            for(int i=0;i<8;i++)crc=(crc>>1)^((crc&1)==1?0x92C64265D32139A4UL:0UL);
        }
        return crc.ToString("x")+".customDestinations-ms";
    }
    static bool LocalDestination(string path){
        return !String.IsNullOrEmpty(path)&&path.Length>3&&Char.IsLetter(path[0])&&path[1]==':'&&path[2]=='\\'&&
            path.IndexOf(':',2)<0&&path.IndexOfAny(Path.GetInvalidPathChars())<0;
    }
    static string DestinationArgs(string app,string path,string profile){
        if(String.IsNullOrWhiteSpace(path)||path.Contains("\"")||path.Any(Char.IsControl))return null;
        bool browser=new[]{"chrome","msedge","brave","firefox"}.Contains(app);
        if(browser){
            Uri url;
            if(!Uri.TryCreate(path,UriKind.Absolute,out url)||(url.Scheme!="https"&&url.Scheme!="http")||url.UserInfo.Length!=0)return null;
            if(profile!=null&&(app=="firefox"||!System.Text.RegularExpressions.Regex.IsMatch(profile,@"\A--profile-directory=[\p{L}\p{N}_ -]{1,120}\z")))return null;
            return (profile==null?"":"\""+profile+"\" ")+"\""+url.AbsoluteUri+"\"";
        }
        if(!LocalDestination(path))return null;
        string ext=Path.GetExtension(path).ToLowerInvariant();
        if(app=="devenv"){
            if(!new[]{".sln",".slnf",".slnx",".csproj",".fsproj",".vcxproj",".vbproj",".sqlproj",".shproj"}.Contains(ext)&&!Directory.Exists(path))return null;
        }else if(!new[]{"code","code - insiders","notepad","notepad++","explorer","winword","excel","powerpnt","acrord32","sublime_text","rider64","idea64","pycharm64","webstorm64","antigravity","cursor","ssms","devenv"}.Contains(app))return null;
        if(new[]{".exe",".com",".cmd",".bat",".lnk",".url",".msi",".ps1",".vbs",".scr",".cpl",".hta",".pif",".msc",".reg",".jscript",".wsf"}.Contains(ext))return null;
        if(!File.Exists(path)&&!Directory.Exists(path))return null;
        return "\""+path.TrimEnd('\\')+"\"";
    }
    static Bitmap LinkImage(string path){
        if(!LocalDestination(path)||!path.StartsWith(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData)+"\\",StringComparison.OrdinalIgnoreCase))return null;
        try{
            using(var file=new FileStream(path,FileMode.Open,FileAccess.Read,FileShare.ReadWrite|FileShare.Delete)){
                if(file.Length<6||file.Length>1024*1024||file.ReadByte()!=0||file.ReadByte()!=0||file.ReadByte()!=1||file.ReadByte()!=0)return null;
                file.Position=0;
                using(var icon=new Icon(file,20,20))return icon.ToBitmap();
            }
        }catch(Exception){return null;}
    }
    static string LinkTitle(object link){
        var key=new PropertyKey{fmt=new Guid("F29F85E0-4FF9-1068-AB91-08002B27B3D9"),index=2};
        AppValue value=new AppValue();
        try{
            ((WindowProperties)link).GetValue(ref key,out value);
            return value.kind==31?Marshal.PtrToStringUni(value.ptr):null;
        }catch(COMException){return null;}
        finally{PropVariantClear(ref value);}
    }
    static void ReadDestination(List<JumpRow> rows,object item,string section,string app,string exe){
        if(rows.Count>=32)return;
        var link=item as JumpLink;
        string path=null,title=null,profile=null;
        if(link!=null){
            var value=new StringBuilder(32768);
            link.GetPath(value,value.Capacity,IntPtr.Zero,4);
            path=value.ToString();
            value.Clear();link.Arguments(value,value.Capacity);
            if(value.Length!=0){
                if(!String.Equals(path,exe,StringComparison.OrdinalIgnoreCase))return;
                int count;
                var args=CommandLineToArgvW("app "+value,out count);
                if(args==IntPtr.Zero)return;
                try{
                    path=null;
                    for(int i=1;i<count;i++){
                        string arg=Marshal.PtrToStringUni(Marshal.ReadIntPtr(args,i*IntPtr.Size));
                        if(arg.StartsWith("--profile-directory=",StringComparison.Ordinal))profile=arg;
                        else if(arg.StartsWith("--",StringComparison.Ordinal))continue;
                        else if(path==null)path=arg;
                        else return;
                    }
                }finally{LocalFree(args);}
            }
            title=LinkTitle(item);
        }else if(item is DocumentItem)((DocumentItem)item).GetDisplayName(0x80058000,out path);
        string id=DestinationArgs(app,path,profile);
        if(id==null||rows.Any(row=>row.id==id&&row.section==section))return;
        if(String.IsNullOrWhiteSpace(title))title=LocalDestination(path)?Path.GetFileName(path):path;
        if(String.IsNullOrWhiteSpace(title))return;
        var rowItem=new JumpRow{section=section,id=id,title=title,project=app=="devenv"?path:null};
        rows.Add(rowItem);
        if(link!=null){
            var icon=new StringBuilder(2048);int index;link.GetIcon(icon,icon.Capacity,out index);
            rowItem.icon=LinkImage(icon.ToString());
        }
        if(rowItem.icon==null&&LocalDestination(path))rowItem.icon=AppImage(new AppEntry{path=path});
    }
    static void ReadCustom(List<JumpRow> rows,string appId,string app,string exe){
        string path=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Recent),"CustomDestinations",JumpFileName(appId));
        if(!File.Exists(path))return;
        using(var file=new FileStream(path,FileMode.Open,FileAccess.Read,FileShare.ReadWrite|FileShare.Delete))ReadCustomStream(rows,file,app,exe);
    }
    static void ReadCustomStream(List<JumpRow> rows,Stream file,string app,string exe){
        using(var reader=new BinaryReader(file,Encoding.Unicode,true)){
            if(file.Length<16||file.Length>4194304||reader.ReadUInt32()!=2)return;
            int groups=reader.ReadInt32();if(groups<1||groups>32||reader.ReadUInt32()!=0)return;
            var clsid=new Guid("00021401-0000-0000-C000-000000000046");
            for(int group=0;group<groups&&rows.Count<32;group++){
                int type=reader.ReadInt32();
                if(type==1||type==-1){reader.ReadUInt32();}
                else{
                    if(type!=0&&type!=2)return;
                    int chars=type==0?reader.ReadUInt16():0;
                    if(chars>256)return;
                    string section=Encoding.Unicode.GetString(reader.ReadBytes(chars*2)).TrimEnd('\0');
                    int count=reader.ReadInt32();if(count<0||count>100)return;
                    for(int n=0;n<count&&rows.Count<32;n++){
                        if(new Guid(reader.ReadBytes(16))!=clsid)return;
                        long start=file.Position;
                        var bytes=reader.ReadBytes((int)Math.Min(262144,file.Length-start));
                        var stream=SHCreateMemStream(bytes,(uint)bytes.Length);
                        object link=null;
                        var pos=Marshal.AllocHGlobal(8);
                        try{
                            link=Activator.CreateInstance(Type.GetTypeFromCLSID(clsid));
                            ((PersistJump)link).Load(stream);
                            stream.Seek(0,1,pos);
                            long used=Marshal.ReadInt64(pos);
                            if(used<76||used>bytes.Length)return;
                            file.Position=start+used;
                            if(type==0&&section.Length>0)try{ReadDestination(rows,link,section,app,exe);}catch(COMException){}
                        }finally{
                            Marshal.FreeHGlobal(pos);
                            if(link!=null)Marshal.ReleaseComObject(link);
                            if(stream!=null)Marshal.ReleaseComObject(stream);
                        }
                    }
                }
                if(reader.ReadUInt32()!=0xBABFFBAB)return;
            }
        }
    }
    void ReadDocuments(List<JumpRow> rows,string appId,string app,string exe){
        var lists=(DocumentLists)Activator.CreateInstance(Type.GetTypeFromCLSID(new Guid("86BEC222-30F2-47E0-9F25-60D11CD75C28")));
        try{
            lists.SetAppID(appId);
            var iid=typeof(JumpArray).GUID;
            var unknown=new Guid("00000000-0000-0000-C000-000000000046");
            for(uint kind=0;kind<2;kind++){
                JumpArray items=null;
                try{
                    lists.GetList(kind,12,ref iid,out items);
                    uint count;items.GetCount(out count);
                    for(uint i=0;i<count&&rows.Count<32;i++){
                        object item=null;
                        try{
                            items.GetAt(i,ref unknown,out item);
                            ReadDestination(rows,item,kind==0?T("Gần đây","Recent","最近","最近"):T("Thường dùng","Frequent","常用","よく使う"),app,exe);
                        }catch(COMException){}finally{if(item!=null)Marshal.ReleaseComObject(item);}
                    }
                }catch(COMException){}finally{if(items!=null)Marshal.ReleaseComObject(items);}
            }
        }finally{Marshal.ReleaseComObject(lists);}
    }
    static string ResolveButton(IntPtr h,string executable,IntPtr bar){
        string appId=WindowId(h);
        var root=AutomationElement.FromHandle(bar);
        var buttons=root.FindAll(TreeScope.Descendants,new PropertyCondition(AutomationElement.ClassNameProperty,"Taskbar.TaskListButtonAutomationPeer"));
        var ids=buttons.Cast<AutomationElement>().Select(b=>b.Current.AutomationId).Where(id=>!String.IsNullOrEmpty(id)).ToList();
        var exact=ids.Where(id=>!String.IsNullOrWhiteSpace(appId)&&String.Equals(id,"Appid: "+appId,StringComparison.OrdinalIgnoreCase)).ToList();
        if(exact.Count==1)return exact[0];
        if(!String.IsNullOrEmpty(appId))return null;
        var prefix=executable=="devenv"?"VisualStudio.":executable=="code"?"Microsoft.VisualStudioCode":executable;
        if(String.IsNullOrEmpty(prefix))return null;
        var matches=ids.Where(id=>id.Equals("Appid: "+prefix,StringComparison.OrdinalIgnoreCase)||
            id.StartsWith("Appid: "+prefix.TrimEnd('.')+".",StringComparison.OrdinalIgnoreCase)).ToList();
        return matches.Count==1?matches[0]:null;
    }
    int jumpRequest;
    void AddPinnedProjects(List<JumpRow> rows,string[] paths){
        foreach(var path in paths){
            if(rows.Any(row=>String.Equals(row.project,path,StringComparison.OrdinalIgnoreCase)))continue;
            try{
                string args=DestinationArgs("devenv",path,null);
                if(args==null)continue;
                rows.Add(new JumpRow{project=path,title=Path.GetFileName(path),id=args,icon=AppImage(new AppEntry{path=path})});
            }catch(Exception){}
        }
    }
    void ReadJump(IntPtr h,uint pid,string exe,Action<List<JumpRow>> done){
        int request=System.Threading.Interlocked.Increment(ref jumpRequest);
        var pinned=opt.vsPins.ToArray();
        var initial=GetForegroundWindow();
        var worker=new System.Threading.Thread(new System.Threading.ThreadStart(()=>{
            var rows=new List<JumpRow>();
            try{
                uint current;GetWindowThreadProcessId(h,out current);
                if(current!=pid||current==0||String.IsNullOrEmpty(exe))return;
                string app=Path.GetFileNameWithoutExtension(exe).ToLowerInvariant();
                if(app=="devenv")AddPinnedProjects(rows,pinned);
                string appId=WindowId(h);
                if(String.IsNullOrWhiteSpace(appId)){
                    var bar=FindWindow("Shell_TrayWnd",null);
                    if(!ExplorerBar(bar))return;
                    var bridge=FindWindowEx(bar,IntPtr.Zero,"Windows.UI.Composition.DesktopWindowContentBridge",null);
                    string key=ResolveButton(h,app,!IsWindowVisible(bar)&&bridge!=IntPtr.Zero?bridge:bar);
                    if(key==null||!key.StartsWith("Appid: ",StringComparison.OrdinalIgnoreCase))return;
                    appId=key.Substring(7);
                }
                if(String.IsNullOrWhiteSpace(appId)||request!=jumpRequest)return;
                try{ReadCustom(rows,appId,app,exe);}catch(Exception){}
                if(request!=jumpRequest)return;
                if(rows.All(row=>row.section==null))ReadDocuments(rows,appId,app,exe);
            }catch(Exception){}
            finally{
                Post(()=>{
                    uint current;GetWindowThreadProcessId(h,out current);
                    if(!running||current!=pid||request!=jumpRequest||GetForegroundWindow()!=initial){DisposeJumpIcons(rows);return;}
                    done(rows);
                });
            }
        }));
        worker.IsBackground=true;worker.SetApartmentState(System.Threading.ApartmentState.STA);worker.Start();
    }
    static void DisposeJumpIcons(List<JumpRow> entries){
        foreach(var entry in entries)if(entry.icon!=null){entry.icon.Dispose();entry.icon=null;}
    }
    void ActionSheet(Form f,int anchorX,string heading,List<Tuple<string,string,Action>> commands,List<JumpRow> entries,Action<JumpRow> run){
        if(f.IsDisposed||!running){DisposeJumpIcons(entries);return;}
        var icons=new Dictionary<int,Bitmap>();
        var lines=new List<Tuple<string,string,Action>>();
        var projects=new Dictionary<int,string>();
        Func<string,int> rank=path=>opt.vsPins.FindIndex(p=>String.Equals(p,path,StringComparison.OrdinalIgnoreCase));
        Action rebuild=()=>{
            lines.Clear();projects.Clear();icons.Clear();
            var seen=new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            string section=null;
            foreach(var entry in entries.OrderBy(r=>r.project!=null&&rank(r.project)>=0?rank(r.project):Int32.MaxValue)){
                if(entry.project!=null&&!seen.Add(entry.project))continue;
                string label=entry.project!=null&&rank(entry.project)>=0?T("Đã ghim","Pinned","已固定","ピン留め済み"):
                    entry.section??T("Gần đây","Recent","最近","最近");
                if(section!=label){section=label;lines.Add(Tuple.Create("",section,(Action)null));}
                var current=entry;
                if(entry.project!=null)projects[lines.Count]=entry.project;
                if(entry.icon!=null)icons[lines.Count]=entry.icon;
                lines.Add(Tuple.Create("\uE8A5",entry.title,(Action)(()=>run(current))));
            }
        };
        rebuild();
        int offset=0;
        int available=(int)(Screen.FromControl(f).WorkingArea.Height*96.0/Math.Max(96,GetDpiForWindow(f.Handle)));
        int count=Math.Min(lines.Count,Math.Max(2,Math.Min(11,(available-140-commands.Count*36)/32)));
        int footer=44+count*32+(count>0?9:0);
        int w=count==0?276:356;
        Action redraw=null;
        Action<int> scroll=step=>{offset=Math.Max(0,Math.Min(lines.Count-count,offset+step));redraw();};
        Flyout(f,"action",w,footer+commands.Count*36+10,(g,mouse)=>{
            Caption(g,heading,new Rectangle(18,6,w-88,36),14,Highlight,true);
            if(lines.Count>count)for(int arrow=0;arrow<2;arrow++){
                bool enabled=arrow==0?offset>0:offset+count<lines.Count;
                var box=new Rectangle(w-79+arrow*33,9,29,29);
                if(enabled&&box.Contains(mouse))Surface(g,box,14,Color.FromArgb(75,accent),Color.FromArgb(32,fg));
                Caption(g,arrow==0?"\uE70E":"\uE70D",box,12,enabled?fg:Color.FromArgb(87,fg),false,StringAlignment.Center,"Segoe MDL2 Assets");
            }
            if(count>0)using(var pen=new Pen(Color.FromArgb(55,fg)))g.DrawLine(pen,18,footer-5,w-18,footer-5);
            for(int n=0;n<count+commands.Count;n++){
                bool top=n<count;
                if(top&&n+offset>=lines.Count)continue;
                var row=top?lines[n+offset]:commands[n-count];
                var r=new Rectangle(9,top?44+n*32:footer+(n-count)*36,w-18,top?31:35);
                if(row.Item3==null){Caption(g,row.Item2,new Rectangle(18,r.Y,w-36,r.Height),12,Highlight,true);continue;}
                if(r.Contains(mouse))Surface(g,r,13,Color.FromArgb(75,accent),Color.FromArgb(32,fg));
                var ink=row.Item1=="\uE8BB"?(opt.light?Color.Firebrick:Color.LightSalmon):fg;
                Bitmap sprite;
                if(top&&icons.TryGetValue(n+offset,out sprite)){
                    g.InterpolationMode=InterpolationMode.HighQualityBicubic;
                    g.PixelOffsetMode=PixelOffsetMode.Half;
                    g.DrawImage(sprite,new Rectangle(20,r.Top+(r.Height-18)/2,18,18));
                    g.PixelOffsetMode=PixelOffsetMode.Default;
                }else Caption(g,row.Item1,new Rectangle(13,r.Top,32,r.Height),14,ink,false,StringAlignment.Center,"Segoe MDL2 Assets");
                string project;
                bool canPin=top&&projects.ContainsKey(n+offset);
                if(canPin&&projects.TryGetValue(n+offset,out project)){
                    var pinRect=new Rectangle(w-46,r.Top,35,r.Height);
                    bool pinned=rank(project)>=0;
                    if(pinRect.Contains(mouse))Surface(g,pinRect,12,Color.FromArgb(120,accent),Color.FromArgb(42,fg));
                    Caption(g,pinned?"\uE77A":"\uE718",pinRect,14,pinned?Highlight:fg,false,StringAlignment.Center,"Segoe MDL2 Assets");
                }
                Caption(g,row.Item2,new Rectangle(49,r.Top,w-(canPin?101:65),r.Height),13,ink);
            }
        },point=>{
            if(point.X<9||point.X>=w-9)return;
            if(point.Y<44){if(lines.Count>count&&point.X>w-79)scroll(point.X>w-46?count-1:1-count);return;}
            Action act=null;
            if(point.Y<44+count*32){
                int index=offset+(point.Y-44)/32;
                if(index>=lines.Count)return;
                string path;
                if(point.X>=w-46&&projects.TryGetValue(index,out path)){
                    int existing=rank(path);
                    if(existing>=0)opt.vsPins.RemoveAt(existing);else opt.vsPins.Insert(0,path);
                    Save();rebuild();offset=0;redraw();return;
                }
                act=lines[index].Item3;
            }
            else if(point.Y>=footer&&point.Y<footer+commands.Count*36)act=commands[(point.Y-footer)/36].Item3;
            if(act!=null){ClosePopup();Post(act);}
        },null,0,anchorX,paint=>redraw=paint);
        if(popup!=null&&(lines.Count>count||projects.Count>0))popup.MouseWheel+=(o,e)=>scroll(-Math.Sign(e.Delta)*3);
        if(popup!=null)popup.Disposed+=(o,e)=>DisposeJumpIcons(entries);else DisposeJumpIcons(entries);
    }
    void Actions(Item item,Form f,Point pt,int part){
        var rows=new List<Tuple<string,string,Action>>();
        Action<string,string,Action> add=(mark,label,action)=>rows.Add(Tuple.Create(mark,label,action));
        ClosePopup();int anchorX=f.Left+pt.X;
        string heading="Desktop";
        if(item!=null&&(item.hwnd!=IntPtr.Zero||Pinned(item.app)!=null)){
            var h=item.hwnd;
            var a=Pinned(item.app)??Identify(h,item.app);
            string exe=null;uint pid;
            GetWindowThreadProcessId(h,out pid);
            try{if(pid!=0)using(var proc=Process.GetProcessById((int)pid))exe=proc.MainModule.FileName;}catch(Exception){}
            heading=a==null?item.app:a.title;
            if(a==null&&exe!=null&&File.Exists(exe)){
                a=new AppEntry{id=exe,path=exe,title=Path.GetFileNameWithoutExtension(exe),exe=exe};
                apps.Add(a);heading=a.title;
            }
            if(a!=null){
                var entry=a;
                bool pin=opt.pins.Contains(entry.id);
                add(pin?"\uE77A":"\uE718",pin?T("Bỏ ghim","Unpin","取消固定","ピンを外す"):T("Ghim ứng dụng","Pin app","固定","ピン留め"),()=>{ToggleApp(opt.pins,entry);RefreshWindows();});
                add("\uE710",T("Mở ứng dụng","Launch app","启动应用","アプリを開く"),()=>Launch(entry));
            }
            string browser=Path.GetFileNameWithoutExtension(exe??"").ToLowerInvariant();
            var pinCommand=rows.Count>0?rows[0]:null;
            if(pinCommand!=null)rows.RemoveAt(0);
            if(new[]{"chrome","msedge","brave","firefox"}.Contains(browser)){
                Action<string> open=args=>{try{Process.Start(new ProcessStartInfo(exe,args){UseShellExecute=false});}catch(Exception e){MessageBox.Show(e.Message,"Desktop");}};
                add("\uE8A7",T("Cửa sổ mới","New window","新窗口","新しいウィンドウ"),()=>open(browser=="firefox"?"-new-window about:blank":"--new-window about:blank"));
                add("\uE72E",T("Cửa sổ ẩn danh","Private window","隐私窗口","プライベート ウィンドウ"),()=>open(browser=="msedge"?"-inprivate":browser=="firefox"?"-private-window":"--incognito"));
            }
            if(h!=IntPtr.Zero){
                if(pinCommand!=null)rows.Add(pinCommand);
                add("\uE921",T("Thu nhỏ","Minimize","最小化","最小化"),()=>ShowWindowAsync(h,6));
                add("\uE8BB",T("Đóng cửa sổ","Close window","关闭窗口","ウィンドウを閉じる"),()=>{
                    uint current;GetWindowThreadProcessId(h,out current);
                    if(current==pid&&pid!=0)PostMessage(h,16,IntPtr.Zero,IntPtr.Zero);
                });
                if(!smoke){
                    ReadJump(h,pid,exe,entries=>{
                        if(f.IsDisposed||popup!=null){DisposeJumpIcons(entries);return;}
                        ActionSheet(f,anchorX,heading,rows,entries,entry=>{
                            uint current;GetWindowThreadProcessId(h,out current);
                            if(current==0||current!=pid)return;
                            try{Process.Start(new ProcessStartInfo(exe,entry.id){UseShellExecute=false});}
                            catch(Exception){if(tray!=null)tray.ShowBalloonTip(2500,"Desktop",T("Không mở được mục này.","Cannot open this item.","无法打开此项目。","項目を開けません。"),ToolTipIcon.Info);}
                        });
                    });
                    return;
                }
            }else if(pinCommand!=null)rows.Add(pinCommand);
        }else{
            add("\uE713",T("Cài đặt","Settings","设置","設定"),()=>ShowSettings(f));
            add("\uE8BB",T("Đóng thanh nổi","Close dock","关闭栏","バーを閉じる"),()=>{StopDock();if(standalone)ShowSettings();});
        }
        ActionSheet(f,anchorX,heading,rows,new List<JumpRow>(),null);
    }
    [DllImport("shell32.dll",CharSet=CharSet.Unicode)]static extern int SHParseDisplayName(string name,IntPtr ctx,out IntPtr pidl,uint mask,IntPtr attrs);
    [StructLayout(LayoutKind.Sequential,CharSet=CharSet.Unicode)]struct ShellIcon{
        public IntPtr icon;public int idx;public uint attrs;
        [MarshalAs(UnmanagedType.ByValTStr,SizeConst=260)]public string display;
        [MarshalAs(UnmanagedType.ByValTStr,SizeConst=80)]public string type;
    }
    [DllImport("shell32.dll",CharSet=CharSet.Unicode)]static extern IntPtr SHGetFileInfo(IntPtr pidl,uint attr,ref ShellIcon icon,uint size,uint flags);
    [DllImport("user32.dll")]static extern bool DestroyIcon(IntPtr h);
    static Bitmap AppImage(AppEntry a){
        IntPtr id=IntPtr.Zero;ShellIcon info=new ShellIcon();
        try{
            if(SHParseDisplayName(a.path,IntPtr.Zero,out id,0,IntPtr.Zero)==0){
                SHGetFileInfo(id,0,ref info,(uint)Marshal.SizeOf(info),0x108);
                if(info.icon!=IntPtr.Zero)using(var ico=Icon.FromHandle(info.icon))return ico.ToBitmap();
            }
        }catch(Exception){}finally{if(info.icon!=IntPtr.Zero)DestroyIcon(info.icon);if(id!=IntPtr.Zero)Marshal.FreeCoTaskMem(id);}
        return SystemIcons.Application.ToBitmap();
    }
    readonly Dictionary<string,Bitmap> iconCache=new Dictionary<string,Bitmap>();
    readonly Dictionary<string,List<Tile>> waitingIcons=new Dictionary<string,List<Tile>>();
    readonly System.Collections.Concurrent.BlockingCollection<AppEntry> iconQueue=new System.Collections.Concurrent.BlockingCollection<AppEntry>();
    bool iconWorker;
    void RequestIcon(Tile b,AppEntry a){
        if(smoke){b.App=SampleIcon(1);return;}
        Bitmap img;
        if(iconCache.TryGetValue(a.id,out img)){b.App=(Image)img.Clone();return;}
        b.App=SystemIcons.Application.ToBitmap();
        List<Tile> waiting;
        if(waitingIcons.TryGetValue(a.id,out waiting)){waiting.Add(b);return;}
        waitingIcons[a.id]=new List<Tile>{b};
        iconQueue.Add(a);
        if(iconWorker)return;
        iconWorker=true;
        var worker=new System.Threading.Thread(new System.Threading.ThreadStart(()=>{
            foreach(var entry in iconQueue.GetConsumingEnumerable()){
                if(iconQueue.IsAddingCompleted)break;
                var image=AppImage(entry);
                Post(()=>{
                    if(iconCache.Count>=256){
                        var key=iconCache.Keys.First();iconCache[key].Dispose();iconCache.Remove(key);
                    }
                    iconCache[entry.id]=image;
                    foreach(var button in waitingIcons[entry.id]){
                        if(button.IsDisposed)continue;
                        button.App.Dispose();button.App=(Image)image.Clone();button.Invalidate();
                    }
                    waitingIcons.Remove(entry.id);
                });
            }
        }));
        worker.IsBackground=true;worker.SetApartmentState(System.Threading.ApartmentState.STA);worker.Start();
    }
    void Catalogue(Form anchor,bool pins){
        var f=Popup(pins?"pins":"start",anchor,530,pins?Math.Min(460,151+84*((opt.pins.Count+4)/5)):628);
        if(f==null)return;
        var search=new TextBox{Width=438,Left=52,Top=20,Font=new Font("Segoe UI",12),BackColor=tile,ForeColor=fg,BorderStyle=BorderStyle.None};
        int filter=0;
        string all=T("Tất cả","All","全部","すべて"),fav=T("Yêu thích","Favorites","收藏","お気に入り"),recent=T("Gần đây","Recent","最近","最近");
        var p=GridViewport(f,pins);Folder opened=null;int limit=40;Action render=null;
        var categories=new[]{all,fav,recent,T("Đã ghim","Pinned","已固定","ピン留め")};
        if(!pins){
            f.Paint+=(o,e)=>{
                Surface(e.Graphics,new Rectangle(15,10,496,40),18,tile,tile);
                Caption(e.Graphics,"\uE721",new Rectangle(20,11,32,38),15,Highlight,false,StringAlignment.Center,"Segoe MDL2 Assets");
            };
            f.Controls.Add(search);
            var tabs=new FlowLayoutPanel{BackColor=Color.Transparent,Left=12,Top=54,Height=41,Width=508,WrapContents=false};
            for(int n=0;n<categories.Length;n++){
                int index=n;Tile tab=null;
                tab=(Tile)Btn(categories[n],()=>{
                    foreach(Tile t in tabs.Controls){t.Selected=t==tab;t.Invalidate();}
                    filter=index;opened=null;limit=40;p.Offset=0;render();
                },119);
                tab.Selected=index==0;tabs.Controls.Add(tab);
            }
            f.Controls.Add(tabs);
        }
        else{
            var title=TextLine("App Default   ·   Win + 0",300);title.Location=new Point(17,6);f.Controls.Add(title);
            var plus=Btn("+  "+all,()=>Catalogue(anchor,false),110);plus.Location=new Point(400,8);f.Controls.Add(plus);
        }
        var footer=TextLine(T("Chuột phải để yêu thích, ghim hoặc tạo nhóm","Right-click to favorite, pin or group","右键收藏、固定或分组","右クリックでお気に入り、ピン、グループ"),490,30);
        footer.Location=new Point(16,f.Height-33);f.Controls.Add(footer);


        string hint=footer.Text;string moving=null;Point origin=Point.Empty;
        Action<string> heading=t=>{var h=TextLine(t,464,26);h.ForeColor=accent;p.Controls.Add(h);};
        Action<IEnumerable<AppEntry>,List<string>> grid=(items,sequence)=>{
            foreach(var a in items){
                var b=(Tile)Btn(a.title,()=>Launch(a),91);b.Height=76;RequestIcon(b,a);
                b.MouseEnter+=(o,e)=>{footer.Text=a.title;footer.ForeColor=Highlight;};b.MouseLeave+=(o,e)=>{footer.Text=hint;footer.ForeColor=fg;};p.Controls.Add(b);
                b.MouseDown+=(o,e)=>{if(e.Button==MouseButtons.Right)AppMenu(a,b);else origin=e.Location;};
                if(sequence==null)continue;
                b.AllowDrop=true;
                b.MouseMove+=(o,e)=>{if(e.Button==MouseButtons.Left&&Math.Abs(e.X-origin.X)+Math.Abs(e.Y-origin.Y)>7){
                    moving=a.id;try{b.DoDragDrop(a.title,DragDropEffects.Move);}finally{moving=null;}
                }};
                b.DragEnter+=(o,e)=>{if(moving!=null&&sequence.Contains(moving))e.Effect=DragDropEffects.Move;};
                b.DragDrop+=(o,e)=>{if(moving!=null&&sequence.Contains(moving)){MoveBefore(sequence,moving,a.id);Save();Post(render);}};
            }
        };
        render=()=>{
            if(f.IsDisposed)return;
            p.SuspendLayout();foreach(Control c in p.Controls.Cast<Control>().ToArray())c.Dispose();
            Func<List<string>,IEnumerable<AppEntry>> from=seq=>apps.Where(a=>seq.Contains(a.id)).OrderBy(a=>seq.IndexOf(a.id));
            var found=apps.Where(a=>a.title.IndexOf(search.Text.Trim(),StringComparison.CurrentCultureIgnoreCase)>=0).ToList();
            if(pins){
                if(opt.pins.Count==0)heading(T("Chọn + rồi chuột phải vào app để ghim.","Choose + and right-click an app to pin.","点 + 并右键固定应用。","+ から右クリックしてピン留め。"));
                grid(from(opt.pins),opt.pins);
            }else if(opened!=null){
                p.Controls.Add(Btn("‹   "+opened.name,()=>{opened=null;render();},247));
                p.Controls.Add(Btn(T("Sửa","Edit","编辑","編集"),()=>EditFolder(opened,null)));
                p.Controls.Add(Btn(T("Bỏ nhóm","Ungroup","解散","解除"),()=>{opt.folders.Remove(opened);opened=null;Save();render();}));
                grid(from(opened.apps).Where(found.Contains),opened.apps);
            }else if(filter>0){
                var seq=filter==1?opt.stars:filter==2?opt.recent:opt.pins;
                grid(from(seq).Where(found.Contains),seq==opt.recent?null:seq);
            }else{
                if(search.Text.Trim()==""){
                    if(opt.folders.Count+opt.stars.Count>0)heading(fav);
                    foreach(var folder in opt.folders){
                        var b=Btn(folder.name+"  ·  "+folder.apps.Count,()=>{opened=folder;render();},91);
                        b.Height=76;b.ForeColor=Rgb(accents[folder.color]);b.BackColor=ControlPaint.Dark(Rgb(accents[folder.color]),.62f);p.Controls.Add(b);
                    }
                    grid(from(opt.stars),opt.stars);if(opt.recent.Count>0)heading(recent);grid(from(opt.recent).Take(10),null);
                }
                heading(all+"   ·   "+found.Count+(scanning?"   …":""));
                grid(found.Take(limit),null);
                if(found.Count>limit)p.Controls.Add(Btn("+  "+(found.Count-limit),()=>{limit+=40;render();},462));
            }
            p.ResumeLayout();
            p.Height=Math.Max(p.Parent.Height,p.Controls.Cast<Control>().Select(c=>c.Bottom+5).DefaultIfEmpty(0).Max());p.Offset=-p.Top;
        };
        refreshMenu=render;f.Disposed+=(o,e)=>{if(refreshMenu==render)refreshMenu=null;};
        search.TextChanged+=(o,e)=>{limit=40;p.Offset=0;render();};
        search.KeyDown+=(o,e)=>{if(e.KeyCode==Keys.Enter){var b=p.Controls.OfType<Tile>().FirstOrDefault(t=>t.App!=null);if(b!=null)b.PerformClick();}};
        render();Reveal(f);if(!pins)search.Focus();if(apps.Count==0)StartCatalogue();
        if(smoke&&!pins){
            var tabs=f.Controls.OfType<FlowLayoutPanel>().Single();
            foreach(var tab in tabs.Controls.OfType<Tile>().Reverse().ToArray())tab.PerformClick();
            if(filter!=0||p.Controls.OfType<Tile>().Count()<30)Environment.Exit(10);
            p.Offset=Int32.MaxValue;
            if(p.Offset<=0||p.Bottom!=p.Parent.Height)Environment.Exit(11);
            p.Offset=0;
        }
    }
}
