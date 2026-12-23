namespace WorkSpace {
internal class Entry {
    [STAThread] static void Main(){
        Console.InputEncoding=Console.OutputEncoding=new UTF8Encoding(false);
        try{
            var data=new JavaScriptSerializer().Deserialize<Dictionary<string,object>>(Console.ReadLine());
            PowerTools.Run((string)data["config"],(string)data["logo"],Convert.ToUInt32(data["appPid"]));
        }catch(Exception e){Console.WriteLine(e.Message.Replace('\n',' ').Replace('\r',' '));}
    }
}
}
