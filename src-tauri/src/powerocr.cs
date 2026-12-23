namespace WorkSpace {
using System.IO;
using System.Drawing.Imaging;

internal static class LocalOcr {
    internal static string Folder;
    const string Lib="tesseract50.dll";
    [DllImport("kernel32.dll",CharSet=CharSet.Unicode,SetLastError=true)]static extern IntPtr LoadLibraryEx(string path,IntPtr file,uint flags);
    [DllImport(Lib,CallingConvention=CallingConvention.Cdecl)]static extern IntPtr TessBaseAPICreate();
    [DllImport(Lib,CallingConvention=CallingConvention.Cdecl)]static extern int TessBaseAPIInit3(IntPtr api,byte[] folder,string languages);
    [DllImport(Lib,CallingConvention=CallingConvention.Cdecl)]static extern void TessBaseAPISetPageSegMode(IntPtr api,int mode);
    [DllImport(Lib,CallingConvention=CallingConvention.Cdecl)]static extern void TessBaseAPISetImage(IntPtr api,IntPtr pixels,int width,int height,int channels,int stride);
    [DllImport(Lib,CallingConvention=CallingConvention.Cdecl)]static extern IntPtr TessBaseAPIGetUTF8Text(IntPtr api);
    [DllImport(Lib,CallingConvention=CallingConvention.Cdecl)]static extern void TessDeleteText(IntPtr text);
    [DllImport(Lib,CallingConvention=CallingConvention.Cdecl)]static extern void TessBaseAPIDelete(IntPtr api);
    static bool loaded;
    internal static string Scan(Bitmap bmp,string languages,int mode){
        if(!loaded){
            if(String.IsNullOrEmpty(Folder))throw new DllNotFoundException();
            foreach(var name in new[]{"leptonica-1.82.0.dll",Lib})
                if(LoadLibraryEx(Path.Combine(Folder,name),IntPtr.Zero,0x900)==IntPtr.Zero)
                    throw new DllNotFoundException(name+" "+Marshal.GetLastWin32Error());
            loaded=true;
        }
        var api=TessBaseAPICreate();
        if(api==IntPtr.Zero)throw new InvalidOperationException("OCR");
        try{
            if(TessBaseAPIInit3(api,Encoding.UTF8.GetBytes(Folder+Path.DirectorySeparatorChar+"\0"),languages)!=0)throw new InvalidOperationException("OCR");
            TessBaseAPISetPageSegMode(api,mode);
            var data=bmp.LockBits(new Rectangle(Point.Empty,bmp.Size),ImageLockMode.ReadOnly,PixelFormat.Format24bppRgb);
            try{
                TessBaseAPISetImage(api,data.Scan0,bmp.Width,bmp.Height,3,data.Stride);
                var text=TessBaseAPIGetUTF8Text(api);
                if(text==IntPtr.Zero)return "";
                try{
                    int n=0;while(Marshal.ReadByte(text,n)!=0)n++;
                    var bytes=new byte[n];Marshal.Copy(text,bytes,0,n);
                    return Encoding.UTF8.GetString(bytes).Trim().Normalize();
                }finally{TessDeleteText(text);}
            }finally{bmp.UnlockBits(data);}
        }finally{TessBaseAPIDelete(api);}
    }
}
}