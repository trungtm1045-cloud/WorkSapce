namespace WorkSpace {
using System.IO;
using System.Diagnostics;
using System.Text.RegularExpressions;

public partial class PowerTools {
    [DllImport("kernel32.dll")] static extern uint SetThreadExecutionState(uint flags);
    readonly Timer polling=new Timer{Interval=400};
    readonly List<Form> floating=new List<Form>();
    DateTime awakeUntil;
    bool awake;
    class Prefix {
        public Dictionary<int,Prefix> children=new Dictionary<int,Prefix>();
        public string replacement;
        public int length;
    }
    volatile Prefix prefixes;
    Prefix current,previousRoot;
    IntPtr typingWindow;
    int lastInput;
    void BuildPrefixes(){
        prefixes=null;
        if(!EnabledAt(19)||!config.expand)return;
        var root=new Prefix();
        foreach(string line in config.snippets.Split('\n')){
            int pos=line.IndexOf('=');
            if(pos<1||pos>32||pos==line.Length-1)continue;
            var key=line.Substring(0,pos).Trim().ToUpperInvariant();
            if(!Regex.IsMatch(key,"^[A-Z0-9]+$"))continue;
            var cursor=root;
            foreach(char letter in key){
                if(!cursor.children.ContainsKey(letter))cursor.children.Add(letter,new Prefix());
                cursor=cursor.children[letter];
            }
            cursor.length=key.Length;
            cursor.replacement=line.Substring(pos+1).Replace("\\n","\r\n");
        }
        prefixes=root;
    }
    // Retain only a position in the configured prefix tree. Tab commits a match.
    bool ExpandSnippet(int key,int mods){
        var root=prefixes;
        if(root==null)return false;
        var window=GetForegroundWindow();
        if(window!=typingWindow||root!=previousRoot||unchecked((uint)(Environment.TickCount-lastInput))>1800)current=root;
        previousRoot=root;typingWindow=window;lastInput=Environment.TickCount;
        if(mods==0&&key==9&&current!=null&&current.replacement!=null){
            var match=current;current=root;
            BeginInvoke(new Action(delegate{
                if(window!=GetForegroundWindow())return;
                Guard(delegate{
                    if(Mods()!=0||match.replacement.Length>65536)return;
                    for(int n=0;n<match.length;n++){Send(8,false);Send(8,true);}
                    TypeText(window,match.replacement,false);
                });
            }));
            return true;
        }
        if(mods!=0||key<48||key>90){current=root;return false;}
        if(current!=null)current.children.TryGetValue(key,out current);
        return false;
    }
    static bool Retired(int i){return i==8||i==15||i==16||i==20||i==22||i==25;}
    bool EnabledAt(int i){return !Retired(i)&&config.tools.Length>i&&config.tools[i].on&&config.tools[i].action==0;}
    void ConfigureExtras(){
        LocalOcr.Folder=config.ocrDir;
        BuildPrefixes();
        polling.Tick-=Poll;polling.Tick+=Poll;
        if(!EnabledAt(13)&&awake)KeepAwake(false);
        if(awake)polling.Start();else polling.Stop();
        foreach(var form in floating.ToArray())if(!EnabledAt((int)form.Tag))form.Close();
        if(!EnabledAt(29)&&highlight!=null)ToggleHighlight();
        if(config.launch>=7&&config.launch<=30&&EnabledAt(config.launch==27?7:config.launch)){
            int index=config.launch;config.launch=-1;
            BeginInvoke(new Action(delegate{LaunchExtra(index);}));
        }
    }
    void StopExtras(){
        if(highlight!=null)ToggleHighlight();
        polling.Dispose();
        if(awake)KeepAwake(false);
        foreach(var f in floating.ToArray())f.Close();
    }
    void Poll(object sender,EventArgs args){
        if(awake&&DateTime.Now>=awakeUntil)KeepAwake(false);
        if(!awake)polling.Stop();
    }
    void KeepAwake(bool on){
        SetThreadExecutionState(on?0x80000003u:0x80000000u);
        awake=on;
        if(on){awakeUntil=DateTime.Now.AddMinutes(config.minutes);polling.Start();}
    }
    static void Warn(Exception ex){MessageBox.Show(ex.Message,"WorkSpace",MessageBoxButtons.OK,MessageBoxIcon.Warning);}
    static void Guard(Action fn){try{fn();}catch(Exception e){Warn(e);}}
    void LaunchExtra(int i){Guard(delegate{RunExtra(i);});}
    void RunExtra(int i){
        switch(i){
            case 27:
                using(var picker=new OpenFileDialog{InitialDirectory=Environment.GetFolderPath(Environment.SpecialFolder.CommonPrograms),Title="Apps & files"}){
                    if(picker.ShowDialog()==DialogResult.OK)Process.Start(picker.FileName);
                }
                break;
            case 7:Console.WriteLine("launcher");break;
            case 29:ToggleHighlight();break;
            case 30:Locksmith();break;
            case 28:
                var mask=floating.FirstOrDefault(f=>(int)f.Tag==28);
                if(mask!=null){mask.Close();return;}
                goto case 9;
            case 9:case 10:case 26:
                if(i==26&&recording!=null){recording.Close();return;}
                var surface=new CanvasTool(4,config);
                overlay=surface;
                surface.Selected=delegate(Rectangle r,Bitmap bitmap){
                    Guard(delegate{
                        if(i==9)ReadText(bitmap);
                        else if(i==10)Lens(r,false);
                        else if(i==28)Curtain(r);
                        else Record(r);
                    });
                };
                surface.FormClosed+=delegate{overlay=null;};surface.Show();surface.Activate();break;
            case 11:Lens(new Rectangle(0,0,380,240),true);break;
            case 12:
                overlay=new CanvasTool(12,config);
                overlay.FormClosed+=delegate{overlay=null;};overlay.Show();overlay.Activate();break;
            case 13:
                KeepAwake(!awake);
                MessageBox.Show(awake?"Awake until "+awakeUntil.ToShortTimeString():"Awake stopped","WorkSpace");break;
            case 14:
                var path=new[]{Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData)}
                    .Select(d=>Path.Combine(d,"PowerToys","PowerToys.exe")).FirstOrDefault(File.Exists);
                if(path==null)throw new Exception(Tr("Install Microsoft PowerToys to pair computers."));
                Process.Start(path,"--open-settings=MouseWithoutBorders");break;
            case 17:Console.WriteLine("ports");break;
            case 18:PasteMenu();break;
            case 19:Snippets();break;
            case 21:Process.Start(Path.Combine(Environment.SystemDirectory,"rundll32.exe"),"sysdm.cpl,EditEnvironmentVariables");break;
            case 23:if(String.IsNullOrWhiteSpace(config.logFile))Console.WriteLine("logs");else TailLog();break;
            case 24:Rename();break;
        }
    }
    string Tr(string source){
        string translated;
        return config!=null&&config.words!=null&&config.words.TryGetValue(source,out translated)?translated:source;
    }
    ToolPopup Popup(int i,string title,int width,int height){
        if(config!=null&&config.captions!=null && i>=0 && i<config.captions.Length && !String.IsNullOrEmpty(config.captions[i]))
            title=config.captions[i]+(i==23&&title.StartsWith("Log Viewer")?title.Substring(10):"");
        var area=Screen.FromPoint(Cursor.Position).WorkingArea;
        var f=new ToolPopup{Text=title,Tag=i,TopMost=true,KeyPreview=true,StartPosition=FormStartPosition.Manual,
            Font=new Font("Segoe UI",10),BackColor=PanelColor,ForeColor=Color.White,
            Bounds=new Rectangle(area.X+(area.Width-width)/2,area.Y+(area.Height-height)/2,width,height)};
        ThemePopup(f);
        f.KeyDown+=delegate(object s,KeyEventArgs e){if(e.KeyCode==Keys.Escape){e.SuppressKeyPress=true;f.Close();}};
        floating.Add(f);f.FormClosed+=delegate{floating.Remove(f);};
        return f;
    }
    static Button Option(Control parent,string title,Action fn){
        var b=new Button{AutoSize=true,Text=title,FlatStyle=FlatStyle.Flat,Margin=new Padding(4)};
        Style(b);b.Click+=delegate{Guard(fn);};parent.Controls.Add(b);return b;
    }
    void Snippets(){
        var map=new Dictionary<string,string>(StringComparer.OrdinalIgnoreCase);
        foreach(var line in config.snippets.Split('\n')){
            int n=line.IndexOf('=');
            if(n>0&&n<line.Length-1)map[line.Substring(0,n).Trim()]=line.Substring(n+1).Replace("\\n","\r\n");
        }
        if(map.Count==0)throw new Exception(Tr("Thêm mẫu trong cài đặt Quick Snippets."));
        PickText(19,"Quick Snippets",map);
    }
    void TailLog(){
        string file=config.logFile;
        if(!File.Exists(file))throw new FileNotFoundException(file);
        var f=Popup(23,"Log Viewer - "+Path.GetFileName(file),820,510);
        var input=new TextBox{Dock=DockStyle.Top};
        Style(input);
        var output=new RichTextBox{Dock=DockStyle.Fill,ReadOnly=true,WordWrap=false,DetectUrls=false,
            Font=new Font("Consolas",10),BackColor=f.BackColor,ForeColor=Color.White};
        var label=new Label{Dock=DockStyle.Top,Height=24,Text=Tr("Filter (regex)")};
        f.Controls.AddRange(new Control[]{new SlimViewport(output,true),input,label});
        var timer=new Timer{Interval=900};
        DateTime stamp=DateTime.MinValue;
        Action refresh=delegate{
            try{
                var latest=File.GetLastWriteTimeUtc(file);
                if(latest==stamp)return;
                var filter=new Regex(input.Text,RegexOptions.IgnoreCase,TimeSpan.FromMilliseconds(50));
                string text;
                using(var stream=new FileStream(file,FileMode.Open,FileAccess.Read,FileShare.ReadWrite|FileShare.Delete)){
                    if(stream.Length>262144)stream.Seek(-262144,SeekOrigin.End);
                    using(var reader=new StreamReader(stream))text=reader.ReadToEnd();
                }
                stamp=latest;label.Text=Tr("Filter (regex)");
                var lines=text.Split('\n');
                output.Clear();
                foreach(string line in lines.Skip(Math.Max(0,lines.Length-500))){
                    if(!filter.IsMatch(line))continue;
                    output.SelectionColor=Regex.IsMatch(line,"error|fail|fatal",RegexOptions.IgnoreCase)?Color.Salmon:Color.White;
                    output.AppendText(line+"\n");
                }
                output.ScrollToCaret();
            }catch(Exception ex){label.Text=ex.Message;}
        };
        input.TextChanged+=delegate{stamp=DateTime.MinValue;};
        timer.Tick+=delegate{refresh();};f.FormClosed+=delegate{timer.Dispose();};
        f.Show();refresh();timer.Start();
    }
    static void MoveItem(string source,string target){
        if(Directory.Exists(source))Directory.Move(source,target);
        else File.Move(source,target);
    }
    void Rename(){
        {
            var paths=new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            var f=Popup(24,"Bulk Rename",760,510);
            f.MinimumSize=new Size(670,350);f.Padding=new Padding(12);
            var panel=new FlowLayoutPanel{Dock=DockStyle.Top,Height=48};
            var fields=new FlowLayoutPanel{Dock=DockStyle.Top,Height=44};
            var pattern=new TextBox{Text="^",Width=190};var change=new TextBox{Text="new_",Width=190};
            Style(pattern);Style(change);
            fields.Controls.AddRange(new Control[]{new Label{Text="Regex",Width=68},pattern,new Label{Text=Tr("Thay bằng"),Width=95},change});
            var list=new ListBox{Dock=DockStyle.Fill,HorizontalScrollbar=true,BackColor=PanelColor,ForeColor=Color.White,BorderStyle=BorderStyle.None};
            f.Controls.Add(new SlimViewport(list,true));f.Controls.Add(fields);f.Controls.Add(panel);
            var plan=new Dictionary<string,string>();
            Action preview=null;
            Option(panel,Tr("+ Tệp"),delegate{
                using(var picker=new OpenFileDialog{Multiselect=true,Filter="Tất cả tệp (*.*)|*.*",Title="Bulk Rename"}){
                    if(picker.ShowDialog()==DialogResult.OK){paths.UnionWith(picker.FileNames);preview();}
                }
            });
            foreach(bool contents in new[]{false,true}){
                Option(panel,contents?Tr("+ Nội dung thư mục"):Tr("+ Thư mục"),delegate{
                    using(var picker=new FolderBrowserDialog{ShowNewFolderButton=false,Description=contents?"Chọn thư mục chứa tệp và thư mục con":"Chọn thư mục cần đổi tên"}){
                        if(picker.ShowDialog()!=DialogResult.OK)return;
                        if(contents)paths.UnionWith(Directory.GetFileSystemEntries(picker.SelectedPath));
                        else paths.Add(picker.SelectedPath);
                        preview();
                    }
                });
            }
            Option(panel,Tr("Bỏ chọn"),delegate{paths.Clear();preview();});
            f.AllowDrop=true;
            f.DragEnter+=delegate(object sender,DragEventArgs e){if(e.Data.GetDataPresent(DataFormats.FileDrop))e.Effect=DragDropEffects.Copy;};
            f.DragDrop+=delegate(object sender,DragEventArgs e){
                var files=e.Data.GetData(DataFormats.FileDrop) as string[];
                if(files!=null){paths.UnionWith(files);preview();}
            };
            var commit=Option(panel,Tr("Đổi tên"),delegate{
                if(MessageBox.Show(f,"Đổi tên "+plan.Count+" mục?","Bulk Rename",MessageBoxButtons.YesNo)!=DialogResult.Yes)return;
                var done=new Stack<KeyValuePair<string,string>>();
                try{foreach(var pair in plan){MoveItem(pair.Key,pair.Value);done.Push(pair);}}
                catch(Exception error){
                    var failed=new List<string>();
                    foreach(var pair in done)try{MoveItem(pair.Value,pair.Key);}catch{failed.Add(pair.Value);}
                    throw new IOException(error.Message+"\n"+String.Join("\n",failed));
                }
                f.Close();
            });
            preview=delegate{
                commit.Enabled=false;plan.Clear();list.Items.Clear();
                try{
                    var regex=new Regex(pattern.Text,RegexOptions.None,TimeSpan.FromMilliseconds(100));
                    var targets=new HashSet<string>(StringComparer.OrdinalIgnoreCase);
                    if(paths.Count==0)list.Items.Add("Kéo thả tệp hoặc thư mục vào đây để xem trước.");
                    foreach(var path in paths){
                        if(Path.GetDirectoryName(path)==null||(!Directory.Exists(path)&&!File.Exists(path)))throw new IOException("Không thể đổi tên: "+path);
                        for(var parent=Directory.GetParent(path);parent!=null;parent=parent.Parent)
                            if(paths.Contains(parent.FullName))throw new IOException("Chọn riêng thư mục cha và các mục bên trong.");
                        var source=Path.GetFileName(path);var name=regex.Replace(source,change.Text);
                        if(name==source)continue;
                        if(name.Length>255||Regex.IsMatch(name,@"^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)",RegexOptions.IgnoreCase)||name.Length==0||name.IndexOfAny(Path.GetInvalidFileNameChars())>=0||name.EndsWith(".")||name.EndsWith(" "))throw new IOException("Invalid name");
                        var dest=Path.Combine(Path.GetDirectoryName(path),name);
                        if(File.Exists(dest)||Directory.Exists(dest)||!targets.Add(dest))throw new IOException("Conflict: "+name);
                        list.Items.Add(path+"   →   "+name);plan.Add(path,dest);
                    }
                    commit.Enabled=plan.Count>0;
                }catch(Exception ex){list.Items.Add(ex.Message);}
            };
            pattern.TextChanged+=delegate{preview();};change.TextChanged+=delegate{preview();};
            preview();f.Show();
        }
    }
    static Bitmap PrepareOcr(Bitmap src,bool invert){
        double factor=Math.Min(2.5,Math.Min(4000.0/Math.Max(src.Width,src.Height),Math.Sqrt(8000000.0/src.Width/src.Height)));
        int w=Math.Max(1,(int)(src.Width*factor)),h=Math.Max(1,(int)(src.Height*factor));
        var bmp=new Bitmap(w+28,h+28,System.Drawing.Imaging.PixelFormat.Format24bppRgb);
        using(var g=Graphics.FromImage(bmp))
        using(var attributes=new System.Drawing.Imaging.ImageAttributes()){
            g.Clear(Color.White);g.InterpolationMode=InterpolationMode.HighQualityBicubic;
            var matrix=new System.Drawing.Imaging.ColorMatrix();
            if(invert){
                matrix.Matrix00=matrix.Matrix11=matrix.Matrix22=-1;
                matrix.Matrix40=matrix.Matrix41=matrix.Matrix42=1;
            }
            attributes.SetColorMatrix(matrix);
            g.DrawImage(src,new Rectangle(14,14,w,h),0,0,src.Width,src.Height,GraphicsUnit.Pixel,attributes);
        }
        return bmp;
    }
    static bool fallbackOcr;
    static string Recognize(Bitmap bitmap,Func<string,string> translate=null){
        fallbackOcr=false;
        int light=0,n=0;
        for(int x=0;x<bitmap.Width;x+=Math.Max(1,bitmap.Width/20))
            for(int y=0;y<bitmap.Height;y+=Math.Max(1,bitmap.Height/20)){
                if(bitmap.GetPixel(x,y).GetBrightness()>0.5)light++;
                n++;
            }
        string tmp=Path.Combine(Path.GetTempPath(),Guid.NewGuid().ToString("N")+".png");
        try{
            using(var prepared=PrepareOcr(bitmap,light*2<n)){
                try{
                    string local=LocalOcr.Scan(prepared,"vie+eng",6);
                    if(local.Length>0)return local;
                }catch(DllNotFoundException){fallbackOcr=true;}catch(BadImageFormatException){fallbackOcr=true;}catch(EntryPointNotFoundException){fallbackOcr=true;}catch(InvalidOperationException){fallbackOcr=true;}
                prepared.Save(tmp,System.Drawing.Imaging.ImageFormat.Png);
            }
            string value=RunOcr(tmp,translate);
            if(value.Length==0&&Math.Max(bitmap.Width,bitmap.Height)<=4000){
                bitmap.Save(tmp,System.Drawing.Imaging.ImageFormat.Png);
                value=RunOcr(tmp,translate);
            }
            return value;
        }finally{File.Delete(tmp);}
    }
    static string CopyValue(TextBoxBase output,bool selection){
        return selection&&output.SelectionLength>0?output.SelectedText:output.Text;
    }
    sealed class OcrResultBox:RichTextBox {
        public Action RequestCopy;
        protected override bool ProcessCmdKey(ref Message msg,Keys keys){
            if(keys==(Keys.Control|Keys.C)){
                if(RequestCopy!=null)RequestCopy();
                return true;
            }
            return base.ProcessCmdKey(ref msg,keys);
        }
    }
    bool recognizing;
    async void ReadText(Bitmap bitmap){
        if(recognizing)return;
        recognizing=true;
        try{
            using(var copy=new Bitmap(bitmap)){
                var f=Popup(9,"Text Extractor",540,312);
                f.Padding=new Padding(14);
                var output=new OcrResultBox{DetectUrls=false,Multiline=true,ReadOnly=true,Dock=DockStyle.Fill,BorderStyle=BorderStyle.None,
                    ScrollBars=RichTextBoxScrollBars.Vertical,Text=Tr("Đang nhận diện…")};
                Style(output);
                var bar=new FlowLayoutPanel{Dock=DockStyle.Bottom,Height=44,Padding=new Padding(0,4,0,0)};
                var status=new Label{AutoSize=true,ForeColor=Muted,Margin=new Padding(8,9,0,0)};
                Action<bool> copyText=delegate(bool selection){
                    try{
                        Clipboard.SetText(CopyValue(output,selection));
                        status.Text=Tr("Đã sao chép");
                    }catch(ExternalException){status.Text=Tr("Clipboard đang bận. Vui lòng sao chép lại.");}
                };
                var button=Option(bar,Tr("Sao chép"),delegate{copyText(false);});
                button.Enabled=false;
                output.RequestCopy=delegate{if(button.Enabled)copyText(true);};
                f.KeyDown+=delegate(object sender,KeyEventArgs e){
                    if(e.Control&&e.KeyCode==Keys.C){
                        e.SuppressKeyPress=true;
                        output.RequestCopy();
                    }
                };
                output.SelectionChanged+=delegate{if(button.Enabled)status.Text="";};
                bar.Controls.Add(status);f.Controls.Add(new SlimViewport(output));f.Controls.Add(bar);
                f.Show();
                string value;
                try{value=await System.Threading.Tasks.Task.Run(()=>Recognize(copy,Tr));}
                catch(Exception e){if(!f.IsDisposed)output.Text=e.Message;return;}
                if(f.IsDisposed)return;
                if(fallbackOcr)f.Text=config.ocrWarning??"OCR vie + eng unavailable";
                Console.WriteLine(fallbackOcr?"ocr-windows":"ocr-local");
                output.Text=value.Length>0?value:Tr("Không nhận diện được chữ. Hãy chọn vùng rộng hơn hoặc kiểm tra gói OCR Windows.");
                button.Enabled=value.Length>0;
                output.Select(0,0);if(f.ContainsFocus)output.Focus();
            }
        }catch(Exception e){Warn(e);}finally{recognizing=false;}
    }
    static string RunOcr(string tmp,Func<string,string> translate){
        Func<string,string> Tr=translate??(s=>s);
        var info=new ProcessStartInfo(Path.Combine(Environment.SystemDirectory,@"WindowsPowerShell\v1.0\powershell.exe"),
            @"-NoProfile -NonInteractive -Command $ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null=[Windows.Storage.StorageFile,Windows.Storage,ContentType=WindowsRuntime]
$null=[Windows.Graphics.Imaging.BitmapDecoder,Windows.Graphics.Imaging,ContentType=WindowsRuntime]
$null=[Windows.Media.Ocr.OcrEngine,Windows.Foundation,ContentType=WindowsRuntime]
$wait=([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {$_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation" + (char)96 + @"1'})[0]
function AwaitResult($op,$type){$wait.MakeGenericMethod($type).Invoke($null,@($op)).GetAwaiter().GetResult()}
$file=AwaitResult ([Windows.Storage.StorageFile]::GetFileFromPathAsync($env:WS_OCR_PATH)) ([Windows.Storage.StorageFile])
$stream=AwaitResult ($file.OpenReadAsync()) ([Windows.Storage.Streams.IRandomAccessStreamWithContentType])
$decoder=AwaitResult ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($stream)) ([Windows.Graphics.Imaging.BitmapDecoder])
$image=AwaitResult ($decoder.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])
$engine=[Windows.Media.Ocr.OcrEngine]::TryCreateFromUserProfileLanguages()
if(!$engine){
    $lang=[Windows.Media.Ocr.OcrEngine]::AvailableRecognizerLanguages | Select-Object -First 1
    if(!$lang){exit 3}
    $engine=[Windows.Media.Ocr.OcrEngine]::TryCreateFromLanguage($lang)
}
$result=AwaitResult ($engine.RecognizeAsync($image)) ([Windows.Media.Ocr.OcrResult])
[Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes(($result.Lines.Text -join [Environment]::NewLine)))"){
            CreateNoWindow=true,UseShellExecute=false,RedirectStandardOutput=true
        };
        info.EnvironmentVariables["WS_OCR_PATH"]=tmp;
        using(var child=Process.Start(info)){
            var response=child.StandardOutput.ReadToEndAsync();
            if(!child.WaitForExit(15000)){child.Kill();throw new TimeoutException("Windows OCR quá thời gian chờ.");}
            if(child.ExitCode==3)throw new Exception(Tr("Cài thêm gói nhận diện văn bản trong Windows Language settings."));
            if(child.ExitCode!=0)throw new Exception(Tr("Windows OCR không sẵn sàng. Kiểm tra các gói ngôn ngữ."));
            return Encoding.UTF8.GetString(Convert.FromBase64String(response.Result.Trim())).Trim();
        }
    }
    Form recording;
    Form RecorderBar(Rectangle area,bool gif,int fps,out Label elapsed){
        var f=Popup(26,"Screen Recorder",440,128);
        f.FormBorderStyle=FormBorderStyle.FixedSingle;f.MaximizeBox=false;f.Padding=new Padding(12);
        var stop=new Button{Text="■   "+Tr(Tr("Dừng")),Dock=DockStyle.Right,Width=104};
        Style(stop);stop.BackColor=Color.FromArgb(182,49,71);
        var details=new Label{Dock=DockStyle.Fill,TextAlign=ContentAlignment.MiddleLeft,ForeColor=Muted,
            Text=(gif?"GIF":"MP4")+"    "+area.Width+" × "+area.Height+"    "+fps+" fps"};
        elapsed=new Label{Dock=DockStyle.Top,Height=25,Text="●   REC     00:00:00",ForeColor=Color.Salmon};
        var stats=new Panel{Dock=DockStyle.Fill};stats.Controls.Add(details);stats.Controls.Add(elapsed);
        stop.Click+=delegate{f.Close();};f.Controls.Add(stats);f.Controls.Add(stop);
        SetWindowDisplayAffinity(f.Handle,0x11);
        return f;
    }
    void Record(Rectangle area){
        bool gif=config.record!="MP4";
        string encoder=(Environment.GetEnvironmentVariable("PATH")??"").Split(';').Select(d=>Path.Combine(d,"ffmpeg.exe")).FirstOrDefault(p=>Path.IsPathRooted(p)&&File.Exists(p));
        if(!gif&&encoder==null)throw new Exception(Tr("MP4 requires ffmpeg.exe on PATH. Choose GIF to use the built-in recorder."));
        using(var save=new SaveFileDialog{Filter=gif?"GIF|*.gif":"MP4|*.mp4",FileName="Capture-"+DateTime.Now.ToString("yyyyMMdd-HHmmss")}){
            if(save.ShowDialog()!=DialogResult.OK)return;
            int fps=Math.Max(1,Math.Min(20,config.frames));
            Label elapsed;
            var f=RecorderBar(area,gif,fps,out elapsed);
            var screen=Screen.FromRectangle(area).WorkingArea;
            f.Location=new Point(screen.Left,area.Top-screen.Top>f.Height?screen.Top:screen.Bottom-f.Height);
            var timer=new Timer{Interval=1000/fps};
            FileStream stream=null;Process ff=null;
            if(gif){
                stream=File.Create(save.FileName);
                try{WriteFrame(stream,area,fps);}
                catch{stream.Dispose();floating.Remove(f);f.Dispose();throw;}
            }
            else ff=Process.Start(new ProcessStartInfo(encoder,"-y -f gdigrab -framerate "+fps+" -offset_x "+area.X+" -offset_y "+area.Y+" -video_size "+area.Width+"x"+area.Height+" -i desktop -vf pad=ceil(iw/2)*2:ceil(ih/2)*2 -pix_fmt yuv420p \""+save.FileName+"\""){UseShellExecute=false,CreateNoWindow=true,RedirectStandardInput=true});
            var start=DateTime.Now;
            timer.Tick+=delegate{
                try{
                    if(gif)WriteFrame(stream,area,fps);
                    else if(ff.HasExited){f.Close();MessageBox.Show("FFmpeg stopped.");return;}
                    elapsed.Text="●   REC     "+(DateTime.Now-start).ToString(@"hh\:mm\:ss");
                }catch(Exception e){f.Close();Warn(e);}
            };
            f.FormClosed+=delegate{
                recording=null;timer.Dispose();
                if(stream!=null){using(stream)stream.WriteByte(59);}
                if(ff!=null)using(ff){if(!ff.HasExited){ff.StandardInput.WriteLine("q");ff.WaitForExit(5000);}}
            };
            recording=f;f.Show();timer.Start();
        }
    }
    // Keep a local palette per frame so each capture retains its own colors.
    static void WriteFrame(Stream output,Rectangle r,int fps){
        using(var frame=new Bitmap(r.Width,r.Height))
        using(var data=new MemoryStream()){
            using(var g=Graphics.FromImage(frame))g.CopyFromScreen(r.Location,Point.Empty,r.Size);
            frame.Save(data,System.Drawing.Imaging.ImageFormat.Gif);
            var bytes=data.ToArray();
            int paletteSize=3*(2<<(bytes[10]&7));
            int offset=13+paletteSize;
            while(bytes[offset]==33){
                offset+=2;
                while(bytes[offset]!=0)offset+=bytes[offset]+1;
                offset++;
            }
            if(bytes[offset]!=44)throw new InvalidDataException("Unsupported GIF frame");
            if(output.Position==0){
                output.Write(Encoding.ASCII.GetBytes("GIF89a"),0,6);
                output.Write(bytes,6,7+paletteSize);
                var loop=new byte[]{33,255,11,78,69,84,83,67,65,80,69,50,46,48,3,1,0,0,0};
                output.Write(loop,0,loop.Length);
            }
            output.Write(new byte[]{33,249,4,4,(byte)(100/fps),0,0,0},0,8);
            output.Write(bytes,offset,9);output.WriteByte((byte)(128|(bytes[10]&7)));
            output.Write(bytes,13,paletteSize);
            output.Write(bytes,offset+10,bytes.Length-offset-11);
        }
    }
}
}
