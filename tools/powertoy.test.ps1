# Windows PowerShell 5.1, same compiler and references as the app.
param([switch]$Windows,[switch]$Ocr,[switch]$Picker)
$ErrorActionPreference='Stop'
$root=Split-Path $PSScriptRoot -Parent
$src=(@('powertoy','powerextras','powerwindows','powerdesk','powerocr','powerscroll')|ForEach-Object{
    Get-Content -LiteralPath "$root/src-tauri/src/$_.cs" -Encoding UTF8 -Raw
}) -join "`n"
$src+=@'
namespace WorkSpace {
public partial class PowerTools {
    [DllImport("user32.dll")] static extern uint GetClipboardSequenceNumber();
    static void Check(bool ok,string message){
        if(!ok)throw new Exception(message);
        Console.WriteLine("PASS "+message);
    }
    static void Pump(int ms){
        var clock=System.Diagnostics.Stopwatch.StartNew();
        while(clock.ElapsedMilliseconds<ms){Application.DoEvents();System.Threading.Thread.Sleep(10);}
    }
    static ListBox Items(Form form){return form.Controls.OfType<SlimViewport>().Single().Controls.OfType<Panel>().Single().Controls.OfType<ListBox>().Single();}
    public static void Test(string path,bool windows,bool ocr,string folder,bool pickerOnly){
        LocalOcr.Folder=folder;
        var chord=new Chord();
        var shortcuts=new[]{new Binding{on=true,key=9,mods=1},new Binding{on=true,key=65,mods=1,extraKeys=new[]{66}},
            new Binding{on=true,key=65,mods=1,extraKeys=new[]{67,68}},new Binding{on=true,key=179,mods=2}};
        Check(chord.Match(shortcuts,65,1,false)==-2&&chord.Match(shortcuts,65,0,false)==-1,"Alt+A prefix and modifier guard");
        chord.prefix.Add(65);
        Check(chord.Match(shortcuts,66,1,false)==1&&chord.Match(shortcuts,67,1,false)==-2&&chord.Match(shortcuts,90,1,false)==-1,"Alt+A+B and mismatched chord");
        chord.prefix.Add(67);
        Check(chord.Match(shortcuts,68,1,false)==2,"Alt+A+C+D");
        chord.prefix.Clear();
        Check(chord.Match(shortcuts,179,2,false)==3&&chord.Match(shortcuts,9,5,false)==0,"media key and reverse switch");
        var handles=new List<IntPtr>();
        var titles=new List<string>();
        int ordinary=0;
        foreach(int id in new[]{1,2,3,4})
            AddSwitchEntry(handles,titles,ref ordinary,(IntPtr)id,id.ToString(),id%2==1?0x40008:0x40000);
        Check(string.Join("",titles)=="2413"&&handles.Select(h=>h.ToString()).SequenceEqual(titles),"Alt+Tab pinned last and paired handles");
        Check(SwitchStart(handles,(IntPtr)1,false)==0&&SwitchStart(handles,(IntPtr)2,false)==1,"Alt+Tab normal first");
        Check(SwitchStart(handles,(IntPtr)3,true)==2&&SwitchStart(handles,(IntPtr)2,true)==3,"reverse cycle skips foreground");
        Check(SwitchStart(new List<IntPtr>{(IntPtr)1},(IntPtr)1,false)==0,"single pinned window");
        var raw="{\"name\":\"x,y\",\"n\":123.450,\"arr\":[1,2]}";
        var formatted=PrettyJson(raw);
        Check(formatted.Contains(Environment.NewLine)&&formatted.Contains("123.450")&&formatted.Contains("x,y"),"JSON");
        Check(PrettyXml("<a><b>3</b></a>").Contains(Environment.NewLine),"XML");
        Check(Marshal.SizeOf(typeof(Entry))==(IntPtr.Size==8?40:28),"INPUT layout");
        Check(Retired(8)&&Retired(16)&&!Retired(19),"shortcut migration");
        var dir=System.IO.Directory.CreateDirectory(System.IO.Path.Combine(System.IO.Path.GetTempPath(),Guid.NewGuid().ToString("N"))).FullName;
        try{
            string a=dir+"\\a",b=dir+"\\b";
            System.IO.Directory.CreateDirectory(a);
            System.IO.File.WriteAllText(a+"\\a.txt","abc");
            using(var held=System.IO.File.OpenRead(a+"\\a.txt")){
                Check(Owners(a+"\\a.txt").Contains("PID "+System.Diagnostics.Process.GetCurrentProcess().Id+" "),"File Locksmith");
            }
            MoveItem(a+"\\a.txt",a+"\\b.txt");MoveItem(a,b);
            Check(System.IO.File.ReadAllText(b+"\\b.txt")=="abc","file and folder rename");
        }finally{System.IO.Directory.Delete(dir,true);}
        if(ocr)foreach(bool dark in new[]{false,true}){
            using(var bmp=new Bitmap(310,38))
            using(var font=new Font("Segoe UI",12)){
                using(var g=Graphics.FromImage(bmp)){
                    g.Clear(dark?Color.Black:Color.White);
                    g.DrawString("WorkSpace 12345",font,dark?Brushes.White:Brushes.Black,4,4);
                }
                Check(Recognize(bmp).IndexOf("workspace 12345",StringComparison.OrdinalIgnoreCase)>=0,dark?"OCR dark":"OCR light");
            }
        }
        if(ocr)foreach(bool dark in new[]{false,true})foreach(int pt in new[]{9,12,16}){
            using(var bmp=new Bitmap(300,40))
            using(var font=new Font("Segoe UI",pt)){
                string phrase="M\u00e3 ph\u00f2ng ban";
                using(var g=Graphics.FromImage(bmp)){
                    g.Clear(dark?Color.Black:Color.White);
                    g.DrawString(phrase,font,dark?Brushes.White:Brushes.Black,4,4);
                }
                Check(Recognize(bmp)==phrase,"Vietnamese OCR "+pt+(dark?" dark":" light"));
            }
        }
        if(!windows)return;
        using(var stream=new System.IO.MemoryStream(System.IO.File.ReadAllBytes(path)))Logo=new Icon(stream,32,32);
        using(var host=new PowerTools())
        using(var target=new Form{Size=new Size(330,250),StartPosition=FormStartPosition.Manual,Location=new Point(60,60),BackColor=Color.Red,TopMost=true}){
            host.config=new Config{mouse="#ef9988",accent="#ef9988"};
            if(!pickerOnly){
            target.Show();Pump(120);
            var iconMethod=typeof(WindowGrid).GetMethod("ReadIcon",System.Reflection.BindingFlags.NonPublic|System.Reflection.BindingFlags.Static);
            using(var actual=(Icon)iconMethod.Invoke(null,new object[]{target.Handle}))
            using(var a=actual.ToBitmap())
            using(var b=Logo.ToBitmap()){
                bool match=a.Size==b.Size;
                for(int i=0;match&&i<a.Width;i++)for(int j=0;j<a.Height;j++)
                    if(a.GetPixel(i,j).ToArgb()!=b.GetPixel(i,j).ToArgb())match=false;
                Check(match,"Alt+Tab icon");
            }
            using(var surface=new ZoomSurface())using(var image=new Bitmap(8,8)){
                image.SetPixel(3,3,Color.Gray);surface.image=image;surface.Sharpen();
                Check(image.GetPixel(3,3).R>Color.Gray.R,"zoom edge enhancement");
            }
            using(var frames=new System.IO.MemoryStream()){
                WriteFrame(frames,target.RectangleToScreen(new Rectangle(40,40,120,80)),8);
                frames.WriteByte(59);frames.Position=0;
                using(var image=Image.FromStream(frames))Check(image.Width==120&&image.Height==80,"GIF recording frame");
            }
            host.PinRegion(target.RectangleToScreen(new Rectangle(40,40,120,80)));
            var crop=host.floating.Single();Pump(100);
            Check(crop.Icon==Logo&&crop.Visible,"DWM crop and app icon");
            using(var cover=new Form{Bounds=target.Bounds,StartPosition=FormStartPosition.Manual,TopMost=true,BackColor=Color.Blue}){
                cover.Show();target.BackColor=Color.Lime;Pump(300);
                var center=crop.PointToScreen(new Point(crop.ClientSize.Width/2,crop.ClientSize.Height/2));
                using(var sample=new Bitmap(1,1)){
                    using(var g=Graphics.FromImage(sample))g.CopyFromScreen(center,Point.Empty,sample.Size);
                    var color=sample.GetPixel(0,0);
                    Check(color.G>200&&color.R<50&&color.B<50,"covered source still updating");
                }
            }
            var input=new TextBox{Multiline=true,Dock=DockStyle.Fill};
            target.Controls.Add(input);
            target.BringToFront();target.Activate();SetForegroundWindow(target.Handle);input.Focus();
            for(int attempt=0;attempt<20&&(GetForegroundWindow()!=target.Handle||!input.Focused);attempt++)Pump(50);
            Check(GetForegroundWindow()==target.Handle&&input.Focused,"test input focused");
            var seq=GetClipboardSequenceNumber();
            host.PickText(18,"Test paste",new Dictionary<string,string>{{"format",formatted},{"second","other choice"}});
            Pump(100);
            var picker=host.floating.Single(q=>(int)q.Tag==18);
            var items=Items(picker);
            var arrow=typeof(ToolPopup).GetMethod("ProcessCmdKey",System.Reflection.BindingFlags.Instance|System.Reflection.BindingFlags.NonPublic);
            arrow.Invoke(picker,new object[]{new Message(),Keys.Down});
            Check(items.SelectedIndex==1&&items.SelectedItems.Count==1,"paste single selection");
            arrow.Invoke(picker,new object[]{new Message(),Keys.Up});
            typeof(Control).GetMethod("OnMouseClick",System.Reflection.BindingFlags.Instance|System.Reflection.BindingFlags.NonPublic)
                .Invoke(items,new object[]{new MouseEventArgs(MouseButtons.Left,1,10,10,0)});
            Pump(100);
            Check(picker.IsDisposed&&input.Text==formatted&&seq==GetClipboardSequenceNumber(),"click inserts formatted text without clipboard writes");
            host.PickText(18,"Test dismissal",new Dictionary<string,string>{{"format",formatted}});
            Pump(80);target.Activate();Pump(80);
            Check(!host.floating.Any(x=>(int)x.Tag==18),"dismiss on focus loss");
            target.Close();Pump(350);Check(crop.IsDisposed,"crop closes with source");
            host.Lens(Rectangle.Empty,true);Pump(80);
            var zoom=host.floating.Single();
            var scale=zoom.Controls.OfType<FlowLayoutPanel>().Single().Controls.OfType<ComboBox>().Single();
            scale.SelectedIndex=4;Pump(100);
            Check(zoom.Visible&&scale.Text.Contains("8"),"zoom picker");zoom.Close();
            }
            host.PickText(18,"Smart Paste",new Dictionary<string,string>{{"format",formatted},{"second","other choice"}});
            Pump(80);
            using(var testPicker=host.floating.Single()){
                var list=Items(testPicker);
                var keyMethod=typeof(ToolPopup).GetMethod("ProcessCmdKey",System.Reflection.BindingFlags.Instance|System.Reflection.BindingFlags.NonPublic);
                keyMethod.Invoke(testPicker,new object[]{new Message(),Keys.Down});
                Check(list.SelectedIndex==1&&list.SelectedItems.Count==1,"Smart Paste down one item");
                keyMethod.Invoke(testPicker,new object[]{new Message(),Keys.Up});
                Check(list.SelectedIndex==0&&list.SelectedItems.Count==1,"Smart Paste up one item");
                testPicker.Close();
            }
            host.config.snippets=String.Join("\n",Enumerable.Range(1,30).Select(i=>"k"+i+"=text"+i));
            host.Snippets();Pump(60);var snips=host.floating.Single();
            var options=Items(snips);
            var nav=(ToolPopup)snips;
            var cmd=typeof(ToolPopup).GetMethod("ProcessCmdKey",System.Reflection.BindingFlags.Instance|System.Reflection.BindingFlags.NonPublic);
            cmd.Invoke(nav,new object[]{new Message(),Keys.Down});
            Check(options.SelectedIndex==1&&options.SelectedItems.Count==1,"single step down");
            cmd.Invoke(nav,new object[]{new Message(),Keys.Up});
            Check(options.SelectedIndex==0&&options.SelectedItems.Count==1,"single step up");
            var viewport=snips.Controls.OfType<SlimViewport>().Single();
            var thumb=viewport.Controls.Cast<Control>().Single(x=>x.Width==10);
            var methodFlags=System.Reflection.BindingFlags.Instance|System.Reflection.BindingFlags.NonPublic;
            var press=new object[]{new MouseEventArgs(MouseButtons.Left,1,4,thumb.Height-2,0)};
            thumb.GetType().GetMethod("OnMouseDown",methodFlags).Invoke(thumb,press);
            thumb.GetType().GetMethod("OnMouseUp",methodFlags).Invoke(thumb,press);
            Pump(50);
            Check(options.TopIndex>0,"thin scrollbar jumps by click");
            options.TopIndex=0;
            nav.MoveChoice(29);Pump(60);
            Check(options.TopIndex>0&&options.SelectedIndex==29,"scroll follows choice");
            snips.Close();
            using(var text=new RichTextBox{Text="alpha beta"}){
                Check(CopyValue(text,true)=="alpha beta","copy all");
                text.Select(6,4);
                Check(CopyValue(text,true)=="beta"&&CopyValue(text,false)=="alpha beta","copy selection");
            }
            using(var a=new Form())
            using(var b=new Form()){
                a.Show();b.Show();Pump(60);
                using(var grid=new WindowGrid(Screen.PrimaryScreen.WorkingArea,new List<IntPtr>{a.Handle,b.Handle},new List<string>{"A","B"},1,delegate{})){
                    grid.Show();Pump(100);
                    var flags=System.Reflection.BindingFlags.NonPublic|System.Reflection.BindingFlags.Instance;
                    var box=(Rectangle)typeof(WindowGrid).GetMethod("CloseBox",flags).Invoke(grid,new object[]{0});
                    typeof(WindowGrid).GetMethod("OnMouseClick",flags).Invoke(grid,new object[]{new MouseEventArgs(MouseButtons.Left,1,box.Left+5,box.Top+5,0)});
                    Pump(300);
                    Check(a.IsDisposed&&b.Visible&&grid.SelectedIndex==0,"close one tile");
                }
            }
            if(ocr){
                uint before=GetClipboardSequenceNumber();
                using(var bmp=new Bitmap(300,40))
                using(var font=new Font("Segoe UI",12)){
                    using(var g=Graphics.FromImage(bmp)){
                        g.Clear(Color.White);
                        g.DrawString("M\u00e3 ph\u00f2ng ban",font,Brushes.Black,4,4);
                    }
                    host.ReadText(bmp);
                }
                for(int j=0;j<120&&host.recognizing;j++)Pump(50);
                var popup=host.floating.Single();
                var field=popup.Controls.OfType<SlimViewport>().Single().Controls.OfType<Panel>().Single().Controls.OfType<OcrResultBox>().Single();
                Check(field.Text=="M\u00e3 ph\u00f2ng ban"&&GetClipboardSequenceNumber()==before,"OCR opens without clipboard change");
                string copied=null;
                field.RequestCopy=delegate{copied=CopyValue(field,true);};
                var ctrl=typeof(OcrResultBox).GetMethod("ProcessCmdKey",System.Reflection.BindingFlags.NonPublic|System.Reflection.BindingFlags.Instance);
                ctrl.Invoke(field,new object[]{new Message(),Keys.Control|Keys.C});
                Check(copied==field.Text,"Ctrl+C all");
                field.Select(0,2);
                ctrl.Invoke(field,new object[]{new Message(),Keys.Control|Keys.C});
                Check(copied==field.Text.Substring(0,2),"Ctrl+C selected");
                popup.Close();
            }
            if(pickerOnly)return;
            Label elapsed;
            using(var recorder=host.RecorderBar(new Rectangle(0,0,640,360),true,8,out elapsed)){
                recorder.Show();Pump(80);
                Check(recorder.Icon==Logo&&elapsed.Visible&&elapsed.Width>150,"recorder controls");
                recorder.Close();
            }
            host.Rename();Pump(80);host.floating.Single().Close();
            using(var spot=new Spotlight(host.config)){
                spot.Show();Pump(100);Check(spot.Visible,"live spotlight");
                typeof(Control).GetMethod("OnMouseDown",System.Reflection.BindingFlags.Instance|System.Reflection.BindingFlags.NonPublic)
                    .Invoke(spot,new object[]{new MouseEventArgs(MouseButtons.Left,1,0,0,0)});
                Pump(550);Check(!spot.Visible,"spotlight dismissal");
            }
        }
    }
}
}
'@
Add-Type -TypeDefinition $src -ReferencedAssemblies System.Windows.Forms,System.Drawing,System.Web.Extensions,System.Core,Microsoft.CSharp,System.Xml
$folder=Join-Path $root 'src-tauri/target/ocr-test'
if($Ocr){
    New-Item -ItemType Directory -Path $folder -Force | Out-Null
    foreach($file in Get-ChildItem "$root/src-tauri/ocr/*.gz"){
        $gz=New-Object IO.Compression.GzipStream($file.OpenRead(),[IO.Compression.CompressionMode]::Decompress)
        $out=[IO.File]::Create((Join-Path $folder $file.BaseName))
        try{$gz.CopyTo($out)}finally{$out.Dispose();$gz.Dispose()}
    }
}
[WorkSpace.PowerTools]::Test("$root/src-tauri/icons/icon.ico",($Windows.IsPresent -or $Picker.IsPresent),$Ocr.IsPresent,$folder,$Picker.IsPresent)
