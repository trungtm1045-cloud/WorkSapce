namespace WorkSpace {
// Keep native text selection, scrolling and keyboard handling. Clip the system
// rails in a viewport and draw thin, draggable thumbs using the native range.
internal sealed class SlimViewport:Panel {
    const int Rail=10;
    readonly Control target;
    readonly Thumb vertical,horizontal;
    readonly Panel clip;
    internal SlimViewport(Control control,bool both=false){
        target=control;Dock=DockStyle.Fill;BackColor=control.BackColor;
        clip=new Panel{BackColor=BackColor};
        var list=control as ListBox;
        if(list!=null){list.ScrollAlwaysVisible=true;list.IntegralHeight=false;}
        var text=control as RichTextBox;
        if(text!=null){
            text.BorderStyle=BorderStyle.None;
            text.ScrollBars=both?RichTextBoxScrollBars.ForcedBoth:RichTextBoxScrollBars.ForcedVertical;
            text.VScroll+=delegate{RefreshBars();};text.HScroll+=delegate{RefreshBars();};
        }
        target.Dock=DockStyle.None;
        clip.Controls.Add(control);Controls.Add(clip);
        vertical=new Thumb(control,true);Controls.Add(vertical);
        if(both){horizontal=new Thumb(control,false);Controls.Add(horizontal);}
        target.HandleCreated+=delegate{new Observer(this,target.Handle);};
        if(target.IsHandleCreated)new Observer(this,target.Handle);
        Layout+=delegate{
            int w=Math.Max(1,ClientSize.Width-Rail),h=Math.Max(1,ClientSize.Height-(both?Rail:0));
            clip.SetBounds(0,0,w,h);
            control.SetBounds(0,0,w+SystemInformation.VerticalScrollBarWidth,h+(both?SystemInformation.HorizontalScrollBarHeight:0));
            // Use the HWND client area (DPI dependent), including a small overscan.
            control.Width+=w-control.ClientSize.Width+2;
            if(both)control.Height+=h-control.ClientSize.Height+2;
            vertical.SetBounds(w,0,Rail,h);
            if(both)horizontal.SetBounds(0,h,w,Rail);
            RefreshBars();
        };
    }
    void RefreshBars(){
        if(vertical!=null)vertical.Invalidate();
        if(horizontal!=null)horizontal.Invalidate();
    }
    sealed class Observer:NativeWindow {
        readonly SlimViewport view;
        public Observer(SlimViewport owner,IntPtr h){view=owner;AssignHandle(h);}
        protected override void WndProc(ref Message m){
            base.WndProc(ref m);
            switch(m.Msg){
                case 0xf:case 0x115:case 0x114:case 0x20a:case 0x20e:case 0x100:case 0x201:
                    view.RefreshBars();break;
            }
        }
    }
    sealed class Thumb:Control {
        [StructLayout(LayoutKind.Sequential)]
        struct Info {public int size,mask,min,max,page,pos,track;}
        [DllImport("user32.dll")]static extern bool GetScrollInfo(IntPtr h,int bar,ref Info info);
        [DllImport("user32.dll")]static extern IntPtr SendMessage(IntPtr h,int code,IntPtr w,IntPtr l);
        readonly Control target;
        readonly bool vertical;
        int span,travel,start,length,offset;
        bool over;
        public Thumb(Control c,bool y){target=c;vertical=y;DoubleBuffered=true;TabStop=false;BackColor=c.BackColor;SetStyle(ControlStyles.Selectable,false);}
        bool Measure(){
            if(!target.IsHandleCreated)return false;
            var i=new Info{size=Marshal.SizeOf(typeof(Info)),mask=7};
            if(!GetScrollInfo(target.Handle,vertical?1:0,ref i))return false;
            int track=vertical?Height:Width,total=i.max-i.min+1;
            span=total-Math.Max(1,i.page);
            if(span<=0||track<=20)return false;
            length=Math.Max(20,(int)((double)track*i.page/total));
            travel=track-length;
            start=(int)Math.Round((double)travel*(i.pos-i.min)/span);
            return true;
        }
        protected override void OnPaint(PaintEventArgs e){
            if(!Measure())return;
            // Stroke a center line so neither rounded cap is clipped at the track ends.
            e.Graphics.SmoothingMode=SmoothingMode.AntiAlias;
            using(var pen=new Pen(over||Capture?Color.FromArgb(162,177,210):Color.FromArgb(99,111,137),6)){
                pen.StartCap=pen.EndCap=LineCap.Round;
                float from=start+3.5f,to=start+length-3.5f;
                if(vertical)e.Graphics.DrawLine(pen,4.5f,from,4.5f,to);
                else e.Graphics.DrawLine(pen,from,4.5f,to,4.5f);
            }
        }
        void ScrollTo(int point){
            if(!Measure()||travel<=0)return;
            int pos=(int)Math.Round(Math.Max(0,Math.Min(travel,point-offset))*(double)span/travel);
            var list=target as ListBox;
            if(vertical&&list!=null)list.TopIndex=Math.Min(list.Items.Count-1,pos);
            else if(target is RichTextBox){
                var p=new Point();
                ScrollPoint(target.Handle,0x4dd,IntPtr.Zero,ref p);
                if(vertical)p.Y=pos;else p.X=pos;
                ScrollPoint(target.Handle,0x4de,IntPtr.Zero,ref p);
            }else SendMessage(target.Handle,vertical?0x115:0x114,(IntPtr)((Math.Min(pos,65535)<<16)|4),IntPtr.Zero);
            Invalidate();
        }
        [DllImport("user32.dll",EntryPoint="SendMessageW")]static extern IntPtr ScrollPoint(IntPtr h,int code,IntPtr w,ref Point p);
        protected override void OnMouseDown(MouseEventArgs e){
            if(e.Button!=MouseButtons.Left||!Measure())return;
            int point=vertical?e.Y:e.X;
            offset=point>=start&&point<=start+length?point-start:length/2;
            Capture=true;ScrollTo(point);
        }
        protected override void OnMouseMove(MouseEventArgs e){if(Capture)ScrollTo(vertical?e.Y:e.X);}
        protected override void OnMouseUp(MouseEventArgs e){Capture=false;Invalidate();}
        protected override void OnMouseEnter(EventArgs e){over=true;Invalidate();}
        protected override void OnMouseLeave(EventArgs e){over=false;Invalidate();}
    }
}
}
