namespace WorkSpace {
using System.Diagnostics;
using System.Text.RegularExpressions;
using System.IO;
using System.Xml;

// A per-pixel alpha overlay lets DWM composite the live window underneath.
sealed class Spotlight:Form {
    [DllImport("user32.dll")] static extern bool UpdateLayeredWindow(IntPtr h,IntPtr dst,ref Point at,ref Size size,IntPtr src,ref Point origin,uint key,ref uint blend,uint flags);
    [DllImport("gdi32.dll")] static extern IntPtr CreateCompatibleDC(IntPtr dc);
    [DllImport("gdi32.dll")] static extern IntPtr SelectObject(IntPtr dc,IntPtr obj);
    [DllImport("gdi32.dll")] static extern bool DeleteObject(IntPtr obj);
    [DllImport("gdi32.dll")] static extern bool DeleteDC(IntPtr dc);
    protected override CreateParams CreateParams {get{var p=base.CreateParams;p.ExStyle|=0x80000;return p;}}
    // Reuse the screen buffer while the pointer moves, including on 4K displays.
    [StructLayout(LayoutKind.Sequential)]
    struct Header {
        public uint size;public int width,height;public ushort planes,bits;
        public uint compression,bytes;public int x,y;public uint used,important;
    }
    [DllImport("gdi32.dll")] static extern IntPtr CreateDIBSection(IntPtr dc,ref Header header,uint usage,out IntPtr pixels,IntPtr section,uint offset);
    IntPtr dc,bmp,previous;
    Rectangle dirty;
    readonly Timer timer=new Timer{Interval=16};
    readonly Stopwatch fade=new Stopwatch();
    readonly Config cfg;
    Point last;
    Bitmap layer;
    public Spotlight(Config c){
        cfg=c;Icon=PowerTools.Logo;TopMost=true;ShowInTaskbar=false;
        FormBorderStyle=FormBorderStyle.None;StartPosition=FormStartPosition.Manual;
        Bounds=Screen.FromPoint(Cursor.Position).Bounds;
        timer.Tick+=delegate{var p=Cursor.Position;if(fade.IsRunning||last!=p)Draw(fade.IsRunning?last:p);};
        Shown+=delegate{Draw(Cursor.Position);timer.Start();};
        MouseDown+=delegate{if(!fade.IsRunning)fade.Start();};
        KeyDown+=delegate(object sender,KeyEventArgs e){if(e.KeyCode==Keys.Escape)Close();};
        Deactivate+=delegate{Close();};
    }
    protected override void Dispose(bool disposing){
        if(disposing){timer.Dispose();ReleaseBuffer();}
        base.Dispose(disposing);
    }
    void ReleaseBuffer(){
        if(layer!=null){layer.Dispose();layer=null;}
        if(previous!=IntPtr.Zero)SelectObject(dc,previous);
        if(bmp!=IntPtr.Zero)DeleteObject(bmp);
        if(dc!=IntPtr.Zero)DeleteDC(dc);
        previous=dc=bmp=IntPtr.Zero;
    }
    void Draw(Point p){
        double t=fade.Elapsed.TotalMilliseconds/340;
        if(t>=1){Close();return;}
        last=p;
        Rectangle screen=Screen.FromPoint(p).Bounds;
        var size=screen.Size;var at=screen.Location;var zero=Point.Empty;
        if(layer==null||layer.Size!=size){
            ReleaseBuffer();
            dc=CreateCompatibleDC(IntPtr.Zero);
            var header=new Header{size=40,width=size.Width,height=-size.Height,planes=1,bits=32};
            IntPtr pixels;
            bmp=CreateDIBSection(dc,ref header,0,out pixels,IntPtr.Zero,0);
            if(dc==IntPtr.Zero||bmp==IntPtr.Zero){Close();return;}
            previous=SelectObject(dc,bmp);
            layer=new Bitmap(size.Width,size.Height,4*size.Width,System.Drawing.Imaging.PixelFormat.Format32bppPArgb,pixels);
            dirty=new Rectangle(Point.Empty,size);
        }
        int r=cfg.radius+(int)(Math.Min(size.Width,size.Height)*0.5*t*(2-t));
        int y=cfg.spotShape=="ellipse"?r*2/3:r;
        var box=new Rectangle(p.X-at.X-r,p.Y-at.Y-y,2*r,2*y);
        using(var g=Graphics.FromImage(layer))
        using(var path=new GraphicsPath()){
            g.CompositingMode=CompositingMode.SourceCopy;
            using(var shade=new SolidBrush(Color.FromArgb(Math.Max(1,cfg.shade*255/100),Color.Black)))g.FillRectangle(shade,dirty);
            dirty=Rectangle.Inflate(box,cfg.stroke+2,cfg.stroke+2);
            g.SmoothingMode=SmoothingMode.AntiAlias;
            if(cfg.spotShape=="square")path.AddRectangle(box);
            else if(cfg.spotShape=="diamond")path.AddPolygon(new[]{new Point(box.X+r,box.Y),new Point(box.Right,box.Y+y),new Point(box.X+r,box.Bottom),new Point(box.X,box.Y+y)});
            else path.AddEllipse(box);
            // Alpha 1 keeps the clear center hit-testable for the closing click.
            g.CompositingMode=CompositingMode.SourceCopy;
            using(var fill=new SolidBrush(Color.FromArgb(Math.Max(1,cfg.tint*255/100),ColorTranslator.FromHtml(cfg.spotFill))))g.FillPath(fill,path);
            if(cfg.stroke>0)using(var pen=new Pen(ColorTranslator.FromHtml(cfg.mouse),cfg.stroke))g.DrawPath(pen,path);
        }
        uint alpha=0x01000000u|((uint)(255*(1-t))<<16);
        if(!UpdateLayeredWindow(Handle,IntPtr.Zero,ref at,ref size,dc,ref zero,0,ref alpha,2))Close();
    }
}

public partial class PowerTools {
    [DllImport(User)] internal static extern uint GetWindowThreadProcessId(IntPtr hwnd,out uint pid);
    [DllImport(User)] static extern IntPtr WindowFromPoint(Point p);
    [DllImport(User)] static extern IntPtr GetAncestor(IntPtr h,uint flags);

    [DllImport(User)] static extern bool SetWindowDisplayAffinity(IntPtr h,uint flags);
    [DllImport("dwmapi.dll")]static extern int DwmSetWindowAttribute(IntPtr window,int key,ref int value,int size);
    internal static void ThemePopup(Form f){
        f.Icon=Logo;
        f.HandleCreated+=delegate{
            int enabled=1;
            if(DwmSetWindowAttribute(f.Handle,20,ref enabled,4)!=0)DwmSetWindowAttribute(f.Handle,19,ref enabled,4);
            int caption=PanelColor.R|(PanelColor.G<<8)|(PanelColor.B<<16);
            DwmSetWindowAttribute(f.Handle,35,ref caption,4);
        };
    }
    static readonly Color PanelColor=Color.FromArgb(25,29,40),Field=Color.FromArgb(40,46,62),Muted=Color.FromArgb(175,187,208);
    static void Style(Control c){
        c.BackColor=Field;c.ForeColor=Color.White;
        var b=c as Button;
        if(b!=null){b.FlatStyle=FlatStyle.Flat;b.FlatAppearance.BorderSize=0;b.Cursor=Cursors.Hand;b.Padding=new Padding(6,0,6,0);}
    }
    class ZoomSurface:Control {
        public Bitmap image;
        public bool sharp=true;
        byte[] sourcePixels,filtered;
        // Four-neighbour unsharp mask. Reuse buffers and cap work for maximized lenses.
        public void Sharpen(){
            int w=image.Width,h=image.Height;
            if(!sharp||w<3||h<3||w*h>500000)return;
            var data=image.LockBits(new Rectangle(0,0,w,h),System.Drawing.Imaging.ImageLockMode.ReadWrite,System.Drawing.Imaging.PixelFormat.Format32bppArgb);
            try{
                int stride=data.Stride,n=stride*h;
                if(sourcePixels==null||sourcePixels.Length!=n){
                    sourcePixels=new byte[n];filtered=new byte[n];
                }
                var a=sourcePixels;Marshal.Copy(data.Scan0,a,0,n);Buffer.BlockCopy(a,0,filtered,0,n);
                for(int y=1;y<h-1;y++)for(int k=y*stride+4;k<(y+1)*stride-4;k++){
                    if((k&3)==3)continue;
                    int delta=(4*a[k]-a[k-4]-a[k+4]-a[k-stride]-a[k+stride])/6;
                    filtered[k]=(byte)Math.Min(255,Math.Max(0,a[k]+delta));
                }
                Marshal.Copy(filtered,0,data.Scan0,n);
            }finally{image.UnlockBits(data);}
        }
        public ZoomSurface(){DoubleBuffered=true;Dock=DockStyle.Fill;BackColor=Color.Black;}
        protected override void OnPaint(PaintEventArgs e){
            if(image==null)return;
            e.Graphics.InterpolationMode=sharp?InterpolationMode.NearestNeighbor:InterpolationMode.HighQualityBicubic;
            e.Graphics.PixelOffsetMode=PixelOffsetMode.Half;
            e.Graphics.DrawImage(image,ClientRectangle,0,0,image.Width,image.Height,GraphicsUnit.Pixel);
        }
    }
    void Lens(Rectangle r,bool zoom){
        if(!zoom){PinRegion(r);return;}
        var f=Popup(11,"Screen Zoom",450,340);
        f.MinimumSize=new Size(310,190);
        var view=new ZoomSurface();
        var bar=new FlowLayoutPanel{Dock=DockStyle.Top,Height=46,Padding=new Padding(6)};
        var scale=new ComboBox{Width=85,DropDownStyle=ComboBoxStyle.DropDownList,FlatStyle=FlatStyle.Flat};
        var levels=new[]{2,3,4,6,8,12,16};
        foreach(int n in levels)scale.Items.Add(n+"×");
        scale.SelectedIndex=Math.Max(0,Array.IndexOf(levels,config.zoom));
        var crisp=new CheckBox{Text=Tr("Làm nét"),Checked=true,AutoSize=true,Margin=new Padding(12,6,0,0)};
        crisp.CheckedChanged+=delegate{view.sharp=crisp.Checked;view.Invalidate();};
        Style(scale);bar.Controls.AddRange(new Control[]{scale,crisp});f.Controls.Add(view);f.Controls.Add(bar);
        var timer=new Timer{Interval=33};
        var area=Screen.FromPoint(Cursor.Position).WorkingArea;
        f.Location=new Point(Cursor.Position.X<area.Left+area.Width/2?area.Right-f.Width-12:area.Left+12,area.Top+12);
        timer.Tick+=delegate{
            var p=Cursor.Position;
            if(f.WindowState==FormWindowState.Minimized||f.Bounds.Contains(p))return;
            int z=levels[scale.SelectedIndex],w=Math.Max(1,view.Width/z),h=Math.Max(1,view.Height/z);
            var src=new Rectangle(p.X-w/2,p.Y-h/2,w,h);
            if(view.image==null||view.image.Size!=src.Size){
                if(view.image!=null)view.image.Dispose();
                view.image=new Bitmap(w,h);
            }
            var clip=Rectangle.Intersect(src,SystemInformation.VirtualScreen);
            try{using(var g=Graphics.FromImage(view.image)){
                g.Clear(Color.Black);
                if(!clip.IsEmpty)g.CopyFromScreen(clip.Location,new Point(clip.Left-src.Left,clip.Top-src.Top),clip.Size);
            }view.Sharpen();view.Invalidate();}catch(System.ComponentModel.Win32Exception){}
        };
        f.FormClosed+=delegate{timer.Dispose();if(view.image!=null)view.image.Dispose();};
        f.Show();SetWindowDisplayAffinity(f.Handle,0x11);timer.Start();
    }

    void PinRegion(Rectangle r){
        var source=GetAncestor(WindowFromPoint(new Point(r.X+r.Width/2,r.Y+r.Height/2)),2);
        RECT bounds;uint owner;
        if(source==IntPtr.Zero||!GetWindowRect(source,out bounds)||GetWindowThreadProcessId(source,out owner)==0)
            throw new Exception("Hãy chọn vùng bên trong một cửa sổ.");
        var crop=Rectangle.Intersect(r,Rectangle.FromLTRB(bounds.l,bounds.t,bounds.r,bounds.b));
        if(crop.Width<2||crop.Height<2)throw new Exception("Vùng chọn quá nhỏ.");
        crop.Offset(-bounds.l,-bounds.t);
        var f=Popup(10,"Crop & Lock",Math.Max(250,Math.Min(850,r.Width+16)),Math.Max(150,Math.Min(580,r.Height+42)));
        f.BackColor=Color.Black;
        IntPtr thumb;
        if(WindowGrid.DwmRegisterThumbnail(f.Handle,source,out thumb)!=0){
            floating.Remove(f);f.Dispose();throw new Exception("DWM không thể ghim cửa sổ này.");
        }
        var timer=new Timer{Interval=250};
        Action update=delegate{
            uint pid;
            if(GetWindowThreadProcessId(source,out pid)==0||pid!=owner){f.Close();return;}
            Size size;
            if(WindowGrid.DwmQueryThumbnailSourceSize(thumb,out size)!=0){f.Close();return;}
            var c=Rectangle.Intersect(crop,new Rectangle(Point.Empty,size));
            bool visible=!IsIconic(source)&&IsWindowVisible(source)&&c.Width>0&&c.Height>0;
            f.Text=visible?"Crop & Lock":"Crop & Lock · Tạm dừng";
            var props=new WindowGrid.Thumbnail{flags=8};
            if(visible){
                double ratio=Math.Min((double)f.ClientSize.Width/c.Width,(double)f.ClientSize.Height/c.Height);
                int w=(int)(ratio*c.Width),h=(int)(ratio*c.Height);
                int x=(f.ClientSize.Width-w)/2,y=(f.ClientSize.Height-h)/2;
                props=new WindowGrid.Thumbnail{flags=1|2|8,visible=1,left=x,top=y,right=x+w,bottom=y+h,
                    sourceLeft=c.Left,sourceTop=c.Top,sourceRight=c.Right,sourceBottom=c.Bottom};
            }
            if(WindowGrid.DwmUpdateThumbnailProperties(thumb,ref props)!=0)f.Close();
        };
        f.FormClosed+=delegate{timer.Dispose();WindowGrid.DwmUnregisterThumbnail(thumb);};
        f.Resize+=delegate{if(!f.IsDisposed)update();};
        timer.Tick+=delegate{update();};
        f.Show();timer.Start();update();
    }

    [StructLayout(LayoutKind.Sequential)]
    struct KeyData {public ushort vk,scan;public uint flags,time;public UIntPtr extra;}
    [StructLayout(LayoutKind.Sequential)]
    struct MouseData {public int x,y;public uint data,flags,time;public UIntPtr extra;}
    [StructLayout(LayoutKind.Explicit)]
    struct Payload {[FieldOffset(0)]public KeyData key;[FieldOffset(0)]public MouseData mouse;}
    [StructLayout(LayoutKind.Sequential)]
    struct Entry {public uint type;public Payload data;}
    [DllImport(User)]static extern uint SendInput(uint count,Entry[] entries,int size);
    [DllImport(User)]static extern bool GetGUIThreadInfo(uint thread,ref FocusInfo info);
    [StructLayout(LayoutKind.Sequential)]
    struct FocusInfo {public int size,flags;public IntPtr active,focus,capture,menu,move,caret;public RECT rect;}
    [DllImport(User,CharSet=CharSet.Unicode)]static extern int GetClassName(IntPtr hwnd,StringBuilder name,int length);
    [DllImport(User,CharSet=CharSet.Unicode)]static extern IntPtr SendMessageTimeout(IntPtr hwnd,uint msg,IntPtr param,string value,uint flags,uint timeout,out IntPtr result);
    static void TypeText(IntPtr target,string value,bool useEdit=true){
        if(target==IntPtr.Zero||GetForegroundWindow()!=target||Mods()!=0)throw new Exception("Không thể dán. Hãy đặt lại con trỏ và nhả phím tắt.");
        var info=new FocusInfo{size=Marshal.SizeOf(typeof(FocusInfo))};
        var name=new StringBuilder(128);
        if(useEdit&&GetGUIThreadInfo(0,ref info)&&info.active==target&&GetClassName(info.focus,name,128)>0&&
            Regex.IsMatch(name.ToString(),@"^(Edit|RichEdit\w*|WindowsForms\d+\.(Rich)?Edit\w*\..+)$",RegexOptions.IgnoreCase)){
            IntPtr result;
            if(SendMessageTimeout(info.focus,0xc2,(IntPtr)1,value,2,1000,out result)==IntPtr.Zero)
                throw new Exception("Ứng dụng không nhận văn bản.");
            return;
        }
        // Unicode packets only. Never synthesize Enter or write to the clipboard.
        value=value.Replace("\r\n","\n").Replace('\r','\n');
        if(value.Length>65536)throw new Exception("Văn bản quá dài để nhập trực tiếp (64K).");
        for(int start=0;start<value.Length;start+=256){
            if(GetForegroundWindow()!=target||Mods()!=0)throw new Exception("Đã đổi cửa sổ. Dừng nhập.");
            var keys=new Entry[2*Math.Min(256,value.Length-start)];
            for(int k=0;k<keys.Length;k++){
                keys[k].type=1;keys[k].data.key.scan=value[start+k/2];keys[k].data.key.flags=k%2==0?4u:6u;
            }
            if(SendInput((uint)keys.Length,keys,Marshal.SizeOf(typeof(Entry)))!=keys.Length)
                throw new Exception("Cửa sổ đích không cho phép nhập.");
        }
    }
    sealed class ToolPopup:Form {
        internal Action<int> MoveChoice;
        protected override bool ProcessCmdKey(ref Message msg,Keys key){
            if(MoveChoice!=null&&(key==Keys.Up||key==Keys.Down)){
                MoveChoice(key==Keys.Down?1:-1);
                return true;
            }
            return base.ProcessCmdKey(ref msg,key);
        }
    }
    void PickText(int index,string title,Dictionary<string,string> data){
        var original=GetForegroundWindow();
        var f=Popup(index,title,540,430);
        f.FormBorderStyle=FormBorderStyle.FixedSingle;f.MinimizeBox=f.MaximizeBox=false;
        f.Padding=new Padding(14);
        var filter=new TextBox{Dock=DockStyle.Fill,BorderStyle=BorderStyle.None};
        Style(filter);
        var search=new Panel{Dock=DockStyle.Top,Height=38,Padding=new Padding(10,8,10,4),BackColor=Field};
        search.Controls.Add(filter);
        var hint=new Label{Dock=DockStyle.Bottom,Height=31,ForeColor=Muted,TextAlign=ContentAlignment.BottomLeft,
            Text=Tr("Gõ để lọc ↑ ↓ Chọn Enter Chèn Esc Đóng")};
        var items=new ListBox{SelectionMode=SelectionMode.One,Dock=DockStyle.Fill,BorderStyle=BorderStyle.None,DrawMode=DrawMode.OwnerDrawFixed,
            IntegralHeight=false,ItemHeight=52,BackColor=PanelColor,ForeColor=Color.White};
        items.SelectedIndexChanged+=delegate{items.Invalidate();};
        items.DrawItem+=delegate(object sender,DrawItemEventArgs e){
            if(e.Index<0)return;
            var key=(string)items.Items[e.Index];bool selected=items.SelectedIndex==e.Index;
            var r=e.Bounds;
            using(var bg=new SolidBrush(selected?Color.FromArgb(53,69,111):PanelColor))e.Graphics.FillRectangle(bg,r);
            var flags=TextFormatFlags.NoPrefix|TextFormatFlags.SingleLine|TextFormatFlags.EndEllipsis;
            TextRenderer.DrawText(e.Graphics,key,f.Font,new Rectangle(10,r.Top+4,r.Width-20,23),Color.White,flags);
            var v=data[key];v=v.Substring(0,Math.Min(150,v.Length)).Replace("\r","").Replace("\n","  ↵  ");
            TextRenderer.DrawText(e.Graphics,v,f.Font,new Rectangle(10,r.Top+26,r.Width-20,22),Muted,flags);
        };
        Action update=delegate{
            items.BeginUpdate();items.Items.Clear();
            foreach(var pair in data)if(pair.Key.IndexOf(filter.Text,StringComparison.OrdinalIgnoreCase)>=0||
                pair.Value.IndexOf(filter.Text,StringComparison.OrdinalIgnoreCase)>=0)items.Items.Add(pair.Key);
            if(items.Items.Count>0)items.SelectedIndex=0;
            items.EndUpdate();
        };
        bool closing=false;
        Action select=delegate{
            string key=items.SelectedItem as string;
            if(key==null||closing)return;
            closing=true;var value=data[key];f.Close();
            if(GetForegroundWindow()!=original&&!SetForegroundWindow(original))throw new Exception("Không thể trở về ứng dụng đang nhập.");
            TypeText(original,value);
        };
        f.FormClosing+=delegate{closing=true;};
        f.Deactivate+=delegate{if(!closing){closing=true;f.Close();}};
        filter.TextChanged+=delegate{update();};
        items.MouseClick+=delegate(object sender,MouseEventArgs e){
            int i=items.IndexFromPoint(e.Location);
            if(e.Button==MouseButtons.Left&&i>=0){items.SelectedIndex=i;Guard(select);}
        };
        f.KeyDown+=delegate(object sender,KeyEventArgs e){
            if(e.KeyCode==Keys.Enter){e.SuppressKeyPress=true;Guard(select);}
        };
        f.MoveChoice=delegate(int direction){
            if(items.Items.Count>0)items.SelectedIndex=Math.Max(0,Math.Min(items.Items.Count-1,items.SelectedIndex+direction));
        };
        f.Controls.AddRange(new Control[]{new SlimViewport(items),hint,search});
        update();f.Show();f.Activate();filter.Focus();
    }

    static string PrettyJson(string raw){
        // Validate first, then preserve original number, escape and property spelling.
        new JavaScriptSerializer().DeserializeObject(raw);
        var sb=new StringBuilder();int depth=0;bool quoted=false,escape=false;
        foreach(char c in raw){
            if(quoted){
                sb.Append(c);
                if(escape)escape=false;else if(c=='\\')escape=true;else if(c=='"')quoted=false;
                continue;
            }
            if(Char.IsWhiteSpace(c))continue;
            if(c=='"')quoted=true;
            if(c==']'||c=='}'){depth--;sb.AppendLine().Append(' ',2*depth);}
            sb.Append(c);
            if(c==':')sb.Append(' ');
            if(c=='['||c=='{')depth++;
            if(c==','||c=='['||c=='{')sb.AppendLine().Append(' ',2*depth);
        }
        return sb.ToString();
    }
    static string PrettyXml(string raw){
        var xml=new XmlDocument{XmlResolver=null};
        using(var reader=XmlReader.Create(new StringReader(raw),new XmlReaderSettings{DtdProcessing=DtdProcessing.Prohibit,XmlResolver=null}))xml.Load(reader);
        var text=new StringBuilder();
        using(var writer=XmlWriter.Create(text,new XmlWriterSettings{Indent=true,OmitXmlDeclaration=true}))xml.Save(writer);
        return text.ToString();
    }
    void PasteMenu(){
        string value=Clipboard.GetText();if(value.Length==0)throw new Exception("Hãy sao chép văn bản trước.");
        if(value.Length>65536)throw new Exception("Smart Paste hỗ trợ tối đa 64K ký tự.");
        var formats=new Dictionary<string,string>();string raw=value.Trim();
        if(raw.StartsWith("{")||raw.StartsWith("[")){
            try{formats["JSON · Format"]=PrettyJson(raw);}
            catch(ArgumentException){}catch(InvalidOperationException){}catch(FormatException){}
        }
        if(raw.StartsWith("<"))try{formats["XML · Format"]=PrettyXml(raw);}catch(XmlException){}
        formats["Plain text"]=value;
        formats["Base64"]=Convert.ToBase64String(Encoding.UTF8.GetBytes(value));
        try{formats["Decode Base64"]=new UTF8Encoding(false,true).GetString(Convert.FromBase64String(value));}
        catch(FormatException){}catch(DecoderFallbackException){}
        formats["Escape string"]=new JavaScriptSerializer().Serialize(value);
        formats["SQL string"]="'"+value.Replace("'","''")+"'";
        if(value.Length<32000)formats["URL encoding"]=Uri.EscapeDataString(value);
        if(value.Contains("%"))formats["Decode URL"]=Uri.UnescapeDataString(value);
        PickText(18,"Smart Paste",formats);
    }
}
}
