package com.modozu.phonelink;
import java.io.*;
import java.util.*;
import org.json.JSONObject;

// JVM-only protocol test. Excluded from APK.
public final class ProtocolTest {
    public static void main(String[] args)throws Exception{
        BufferedReader input=new BufferedReader(new InputStreamReader(System.in));
        String qr=input.readLine();
        Peer p=Peer.parse(qr);
        String pin=p.pin;
        p.pin=pin.replaceAll(".","0");
        try{p.call("join",qr.split("\\|")[3],"Test");throw new AssertionError("pin");}catch(javax.net.ssl.SSLException expected){}
        p.pin=pin;
        java.util.Set<String> markers=new java.util.HashSet<>(java.util.Arrays.asList(
            "backup:A:doc","backup:A:photo","backup:B:doc","backup:otherPC:doc","legacy"));
        java.util.Set<String> stale=LibraryPolicy.scopedMarkers(markers,"backup:A:");
        stale.remove("backup:A:doc");
        if(!stale.equals(java.util.Collections.singleton("backup:A:photo"))||markers.size()!=5)
            throw new AssertionError("backup scope");
        if(LinkPolicy.staleInput(400)||!LinkPolicy.staleInput(401))throw new AssertionError("pad age");
        if(LinkPolicy.canStart(false,true,false,true,true)||LinkPolicy.canStart(true,false,true,true,false)
            ||LinkPolicy.canStart(false,false,true,true,true)||LinkPolicy.canStart(false,true,true,false,true)
            ||!LinkPolicy.canStart(false,true,true,true,true)||!LinkPolicy.canStart(true,false,false,true,true))throw new AssertionError("opt-in");
        if(LinkPolicy.interval(true,true,false,60,false)!=60||LinkPolicy.interval(true,true,false,20,false)!=90
            ||LinkPolicy.interval(true,false,true,10,false)!=15||LinkPolicy.interval(false,false,false,90,false)!=30
            ||LinkPolicy.interval(true,false,false,60,true)!=90)throw new AssertionError("interval");
        int[] retry={3,6,12,24,48,90,90};
        for(int n=0;n<retry.length;n++)if(LinkPolicy.retry(n+1)!=retry[n])throw new AssertionError("retry");
        if(!LinkPolicy.matches(pin,"WorkSpace-"+pin.substring(0,12))||LinkPolicy.matches(pin,"WorkSpace-fake"))throw new AssertionError("discovery");
        JSONObject j=p.call("join",qr.split("\\|")[3],"Phone Test");
        p.key=j.getString("key");
        if(p.call("state",p.key,"").getBoolean("approved"))throw new AssertionError("preapproval");
        JSONObject pulse=new JSONObject().put("battery",78).put("charging",true).put("background",true).put("enabled",true)
            .put("alerts",new org.json.JSONArray().put(new JSONObject().put("id","a").put("app","Chat").put("preview","Hello"))
            .put(new JSONObject().put("id","b").put("app","Chat").put("preview","OTP 123456")));
        try{p.pulse(pulse);throw new AssertionError("unapproved");}catch(IOException e){if(!"HTTP 403".equals(e.getMessage()))throw e;}
        String cert=String.join("",Collections.nCopies(64,"a")),pkg="com.modozu.phonelink";
        if(!Privacy.updateAllowed(pkg,54,55,cert,cert,cert)||Privacy.updateAllowed(pkg,55,55,cert,cert,cert)
            ||Privacy.updateAllowed(pkg,56,55,cert,cert,cert)||Privacy.updateAllowed(pkg,54,55,cert,"other",cert)
            ||Privacy.updateAllowed(pkg,54,55,cert,cert,"other")||Privacy.updateAllowed("other",54,55,cert,cert,cert))
            throw new AssertionError("APK policy");
        if(!Privacy.validReply("Xin chào\nHẹn gặp lại")||Privacy.validReply(" ")||Privacy.validReply("a\tb")||
            Privacy.validReply(String.join("",Collections.nCopies(501,"z")))||Privacy.validReply(null))throw new AssertionError("reply validation");
        if(Peer.lan("192.168.1.999:80")||Peer.lan("192.168.01.1:80"))throw new AssertionError("Invalid LAN address");
        if(Privacy.preview("Chat","Còn 5 phút",true,true,false).isEmpty())throw new AssertionError("Short number");
        if(!Privacy.preview("Test","hello",true,true,false).equals("Test hello"))throw new AssertionError("public");
        for(String content:new String[]{"OTP","Xác thực","mật khẩu","balance","Code 12345","https://private.test","pin code"})if(!Privacy.preview("Chat",content,true,true,false).isEmpty())throw new AssertionError("sensitive");
        if(!Privacy.preview("Chat","private",false,true,false).isEmpty()||!Privacy.preview("Chat","private",true,false,false).isEmpty()||!Privacy.preview("Chat","private",true,true,true).isEmpty())throw new AssertionError("privacy");
        if(StandbyPolicy.brightness(0)!=1||StandbyPolicy.brightness(40)!=30||
            StandbyPolicy.minutes(4)!=0||StandbyPolicy.index(600000,5,3)!=2||StandbyPolicy.index(900000,5,3)!=0||
            StandbyPolicy.index(1,0,0)!=0||StandbyPolicy.low(19,true)||!StandbyPolicy.low(19,false)||StandbyPolicy.low(20,false)||
            StandbyPolicy.eligible(false,true,false,true,false)||StandbyPolicy.eligible(true,true,true,true,false)||
            StandbyPolicy.eligible(true,true,false,false,false)||!StandbyPolicy.eligible(true,true,false,true,false))
            throw new AssertionError("standby rules");
        try(EventChannel denied=new EventChannel(p,event->{})){throw new AssertionError("pending WebSocket");}
        catch(IOException expected){}
        System.out.println(j.getString("code"));
        input.readLine();
        java.util.concurrent.BlockingQueue<JSONObject> updates=new java.util.concurrent.LinkedBlockingQueue<>();
        try(EventChannel stream=new EventChannel(p,updates::offer)){
            JSONObject first=updates.poll(3,java.util.concurrent.TimeUnit.SECONDS);
            if(first==null||!first.optBoolean("changed"))throw new AssertionError("missing initial event");
            JSONObject infoPacket=new JSONObject().put("remote",true).put("battery",64).put("rtt",27);
            if(!stream.pulse(infoPacket).optBoolean("ack"))throw new AssertionError("ack");
            System.out.println("wss");input.readLine();
            JSONObject push=updates.poll(4,java.util.concurrent.TimeUnit.SECONDS);
            if(push==null||!push.optBoolean("standby")||!push.optBoolean("changed"))throw new AssertionError("standby push");
            Thread.sleep(1050);
            stream.pulse(infoPacket.put("standby",true).put("battery",63).put("padding",String.join("",Collections.nCopies(2500,"a"))));
            System.out.println("standby");input.readLine();
            if(updates.poll(550,java.util.concurrent.TimeUnit.MILLISECONDS)!=null)throw new AssertionError("duplicate event");
            JSONObject alert=new JSONObject().put("id","mock").put("time",55).put("preview","Hello").put("reply",true).put("app","Demo");
            JSONObject notice=new JSONObject().put("enabled",true).put("alerts",new org.json.JSONArray().put(alert));
            stream.pulse(notice);System.out.println("reply-ready");input.readLine();
            JSONObject event=updates.poll(4,java.util.concurrent.TimeUnit.SECONDS);
            if(event==null||!event.optBoolean("changed"))throw new AssertionError("reply event");
            JSONObject command=stream.pulse(notice).getJSONObject("reply");
            if(!"Chào bạn".equals(command.getString("text"))||!"mock".equals(command.getString("id")))throw new AssertionError("wrong reply");
            if(!stream.pulse(notice).isNull("reply"))throw new AssertionError("duplicate reply");
            stream.pulse(notice.put("replyAck",command.getString("ticket")).put("replySent",true));
            System.out.println("reply-result");input.readLine();
        }
        try(EventChannel reconnect=new EventChannel(p,event->{})){
            if(!reconnect.pulse(new JSONObject().put("battery",62)).optBoolean("ack"))throw new AssertionError("reconnect");
        }
        if(LinkPolicy.interval(true,true,true,50,false)!=45||LinkPolicy.offlineDelay(1,true,false)!=15
            ||LinkPolicy.offlineDelay(1,false,true)!=30||LinkPolicy.offlineDelay(6,true,true)!=90)
            throw new AssertionError("idle network");
        AvcPolicy policy=new AvcPolicy(false);
        for(int i=0;i<23;i++)if(policy.tune(80,true,false))throw new AssertionError("early downgrade");
        if(!policy.tune(80,true,false)||policy.fps()!=22||policy.dimensions(1920,1080)[1]!=540)throw new AssertionError("adaptive HD");
        for(int i=0;i<24;i++)policy.tune(80,true,false);
        if(policy.fps()!=15||policy.dimensions(1080,1920)[0]!=360)throw new AssertionError("low");
        for(int i=0;i<480;i++)policy.tune(5,false,true);
        if(policy.fps()!=15)throw new AssertionError("saver");
        for(int i=0;i<480;i++)policy.tune(10,false,false);
        if(policy.fps()!=30)throw new AssertionError("recovery");
        for(int i=0;i<60;i++)policy.adjust(100,true);
        if(policy.rate!=600000)throw new AssertionError("rate floor");
        for(int i=0;i<800;i++)policy.adjust(10,false);
        if(policy.rate!=2400000||!Arrays.equals(AvcPolicy.size(1080,1920,false),new int[]{720,1280})
            ||!Arrays.equals(AvcPolicy.size(2560,1440,true),new int[]{1920,1080})
            ||!Arrays.equals(AvcPolicy.annexB(java.nio.ByteBuffer.wrap(new byte[]{0,0,0,2,65,1})),new byte[]{0,0,0,1,65,1}))
            throw new AssertionError("AVC policy");
        JSONObject start=p.call("screen/start",p.secret,"");
        if(!start.optBoolean("avc")||!start.optBoolean("hdControl"))throw new AssertionError("AVC negotiation");
        String ticket=start.getString("ticket");
        try(EventChannel bad=new EventChannel(p,x->{},"00000000000000000000000000000000")){
            throw new AssertionError("bad ticket");
        }catch(IOException expected){}
        try(EventChannel avc=new EventChannel(p,x->{},ticket)){
            byte[] idr=Arrays.copyOf(new byte[]{0,0,0,-128,0,0,1,0,0,0,0,1,103,66,0,31,0,0,1,104,11,0,0,1,101,1},80000);
            byte[] delta={0,0,0,-128,0,0,2,0,0,0,1,65,1};
            if(!"key".equals(avc.sendVideo(delta.clone()))||!"ok".equals(avc.sendVideo(idr.clone()))
                ||!"slow".equals(avc.sendVideo(delta.clone()))||!"slow".equals(avc.sendVideo(delta.clone()))
                ||!"key".equals(avc.sendVideo(delta.clone()))||!"ok".equals(avc.sendVideo(idr)))
                throw new AssertionError("AVC queue");
            System.out.println("avc");input.readLine();
            byte[] hd={2,0,0,-128,0,0,1,3,45,12,7,0,0,0,0,1,103,66,0,31,0,0,1,104,11,0,0,1,101,1};
            if(!"ok".equals(avc.sendVideo(hd)))throw new AssertionError("HD grant");
            System.out.println("control-hd");input.readLine();
            byte[] move={0,0,0,-128,0,0,2,2,7,0,0,0,1,65,1};
            JSONObject ack=avc.videoReply(move.clone());
            if(!Arrays.equals(Peer.gesture(ack,7),new int[]{7,2500,4000,7500,5000,170})||Peer.gesture(ack,8)!=null)
                throw new AssertionError("HD gesture");
            move[8]=8;
            if(!"key".equals(avc.sendVideo(move)))throw new AssertionError("rotation must reset");
            System.out.println("rotated");input.readLine();
            if(!"jpeg".equals(avc.sendVideo(new byte[]{0,0,0,-128,0,0,3,0})))throw new AssertionError("fallback");
        }
        ByteArrayOutputStream image=new ByteArrayOutputStream();
        javax.imageio.ImageIO.write(new java.awt.image.BufferedImage(96,160,java.awt.image.BufferedImage.TYPE_INT_RGB),"jpeg",image);
        byte[] packet=java.nio.ByteBuffer.allocate(12+image.size()).order(java.nio.ByteOrder.LITTLE_ENDIAN)
            .putInt(4).putInt(80).putInt(0x12345678).put(image.toByteArray()).array();
        long screenBegin=System.nanoTime();
        for(int i=0;i<5;i++)p.screenFrame(ticket,packet);
        System.err.println("PhoneLink local HTTPS average ms = "+(System.nanoTime()-screenBegin)/5000000);
        System.out.println("screen");input.readLine();
        TouchGate gate=new TouchGate("test.app");
        gate.window("other");
        if(gate.grant()!=0)throw new AssertionError("wrong app");
        gate.window("test.app");
        if(p.screenFrame(ticket,packet,gate.grant())!=null)throw new AssertionError("unexpected");
        System.out.println("grant");input.readLine();
        int[] gesture=p.screenFrame(ticket,packet,gate.grant());
        if(!Arrays.equals(gesture,new int[]{1,2500,4000,7500,5000,170})||!gate.accepts(gesture,40)||gate.accepts(gesture,500))throw new AssertionError("touch");
        if(p.screenFrame(ticket,packet,gate.grant())!=null)throw new AssertionError("duplicate");
        gate.rotate();
        if(gate.accepts(gesture,10))throw new AssertionError("rotation");
        gate.window("other");gate.window("test.app");
        if(gate.grant()!=0)throw new AssertionError("revocation");
        p.call("screen/end",ticket,"");
        try{p.screenFrame(ticket,packet);throw new AssertionError("stale");}catch(IOException e){if(!"HTTP 403".equals(e.getMessage()))throw e;}
        p.pulse(new JSONObject().put("background",true).put("sleeping",true).put("interval",90).put("battery",18));
        byte[] cameraBytes={1,2,3,4,5,6,7,8,10,11,12,13};
        byte[] portrait=AvcPolicy.rotateCamera(cameraBytes,4,2,90);
        if(!Arrays.equals(portrait,new byte[]{5,1,6,2,7,3,8,4,10,11,12,13})
            ||!Arrays.equals(cameraBytes,AvcPolicy.rotateCamera(portrait,2,4,270)))throw new AssertionError("NV21");
        if(Peer.endpoint("100.64.0.1:3333"))throw new AssertionError("VPN required");
        Peer.vpn=()->true;
        if(!Peer.endpoint("100.64.0.1:3333")||!Peer.endpoint("100.127.255.255:65535"))throw new AssertionError("VPN");
        for(String bad:new String[]{"100.128.0.1:80","100.63.2.1:443","100.78.900.4:3000","100.66.1.1:0","1.1.1.1:80","100.064.0.2:7000"})
            if(Peer.endpoint(bad))throw new AssertionError("non VPN");
        Peer.vpn=()->false;
        String padId=p.call("pad/request",p.key,"").getString("id");
        int[] move={0,1,1};
        try{p.pad("input",p.key,padId,1,move);throw new AssertionError("pad without approval");}catch(IOException e){if(!"HTTP 403".equals(e.getMessage()))throw e;}
        System.out.println("pad");input.readLine();
        JSONObject response=p.call("state",p.key,"").getJSONObject("pad");
        if(!padId.equals(response.getString("id"))||response.getInt("seconds")<1)throw new AssertionError("pad approval");
        p.pad("input",p.key,padId,1,move);
        p.pad("stop",p.key,padId,2,null);
        try{p.pad("input",p.key,padId,3,move);throw new AssertionError("stopped pad");}catch(IOException e){if(!"HTTP 403".equals(e.getMessage()))throw e;}
        try{p.call("screen/start",p.secret,"");throw new AssertionError("not studio");}catch(IOException e){if(!"HTTP 403".equals(e.getMessage()))throw e;}
        JSONObject cam=p.call("screen/camera",p.secret,"");
        if(cam.getBoolean("control")||cam.getBoolean("avc"))throw new AssertionError("studio rights");
        String camTicket=cam.getString("ticket");
        p.screenFrame(camTicket,packet);
        try{p.screenFrame(camTicket,packet,1);throw new AssertionError("studio control");}catch(IOException e){if(!"HTTP 403".equals(e.getMessage()))throw e;}
        p.call("screen/end",camTicket,"");
        System.out.println("sleep");input.readLine();
        if(p.pulse(pulse).getBoolean("notifications"))throw new AssertionError("defaults");
        System.out.println("pulse");input.readLine();
        if(!p.pulse(pulse).getBoolean("notifications"))throw new AssertionError("enable");
        System.out.println("visible");input.readLine();
        p.pulse(new JSONObject().put("battery",77).put("enabled",false));
        System.out.println("clear");input.readLine();
        String good=p.secret;p.secret=good.replaceAll(".","0");
        try{p.pulse(pulse);throw new AssertionError("wrong key");}catch(IOException e){if(!"HTTP 403".equals(e.getMessage()))throw e;}
        p.secret=good;
        JSONObject s=p.call("state",p.key,"");
        if(!s.getBoolean("web")||!s.getString("source").equals("Project")||!Developer.browserUrl(s.getString("text")))throw new AssertionError("URL");
        if(!s.getJSONObject("event").getString("text").equals("Test build")||!p.pulse(new JSONObject()).getJSONObject("event").getString("text").equals("Test build"))throw new AssertionError("build");
        for(String bad:new String[]{"javascript:alert(1)","file:///tmp/a","intent://evil","http://user:pw@localhost","http://a:99999","https://example.com/#secret","invalid"})if(Developer.browserUrl(bad))throw new AssertionError("invalid URL");
        if(!s.getBoolean("approved")||!s.getBoolean("allowText")||s.getBoolean("allowFiles"))throw new AssertionError("permissions");
        try{p.post("upload",p.key,null,0,"test",null);throw new AssertionError("file");}catch(IOException e){if(!"HTTP 403".equals(e.getMessage()))throw e;}
        p.text("Android → PC");
        System.out.println("resume");
        p.address=input.readLine();
        Peer restored=new Peer();restored.address=p.address;restored.pin=p.pin;restored.secret=p.secret;
        if(!restored.pulse(new JSONObject().put("background",true).put("battery",45)).has("notifications"))throw new AssertionError("background restart");
        try{p.call("resume","wrong","");throw new AssertionError("bad key");}catch(IOException e){if(!"HTTP 403".equals(e.getMessage()))throw e;}
        p.key=p.call("resume",p.secret,"").getString("key");
        if(!"PC → Android".equals(p.call("state",p.key,"").getString("text")))throw new AssertionError("resume");
        byte[] sample=new byte[12*1024*1024+321];
        for(int n=0;n<sample.length;n++)sample[n]=(byte)(n%251);
        String hash=Peer.hex(java.security.MessageDigest.getInstance("SHA-256").digest(sample));
        String[] info={"12345678123456781234567812345678","0",""+sample.length,hash,Peer.encode("Hồ sơ.zip")};
        try{p.request("check",p.key,null,0,"",null,info);throw new AssertionError("rights");}catch(IOException e){if(!"HTTP 403".equals(e.getMessage()))throw e;}
        try{p.call("apk-info",p.key,"");throw new AssertionError("APK rights");}catch(IOException e){if(!"HTTP 403".equals(e.getMessage()))throw e;}
        System.out.println("enable");input.readLine();
        if(!LibraryPolicy.validReceipt(4,2,false)||!LibraryPolicy.validReceipt(4,4,true)
            ||LibraryPolicy.validReceipt(4,-1,false)||LibraryPolicy.validReceipt(4,5,false)
            ||LibraryPolicy.validReceipt(4,3,true)||LibraryPolicy.validReceipt(4,4,false))
            throw new AssertionError("upload receipt");
        for(String bad:new String[]{"", ".ssh",".env.local","../password",".config","credentials","id_rsa_backup",".aws",".docker","credentials.json","secret.txt","secret.pem","id_ed25519","ID_RSA","x.kdbx","private.ppk","a\u202eb","a/b","test.pfx","x\\y","key.jks","a\nb"})
            if(LibraryPolicy.visible(bad))throw new AssertionError("hidden file "+bad);
        for(int mask=0;mask<32;mask++){
            boolean allowed=LibraryPolicy.canTransfer((mask&1)>0,(mask&2)>0,(mask&4)>0,(mask&8)>0,(mask&16)>0);
            if(allowed!=((mask&1)>0||mask==30))throw new AssertionError("transfer gate "+mask);
        }
        if(!LibraryPolicy.visible("Hồ sơ.png")||!LibraryPolicy.validPartial(32,8,8,true)||LibraryPolicy.validPartial(32,8,7,true)||
            LibraryPolicy.validPartial(32,8,12,false)||LibraryPolicy.validPartial(32,38,32,false)||!LibraryPolicy.validPartial(32,8,32,false)||
            !LibraryPolicy.sameOffer("a",12,hash,"a",12,hash)||LibraryPolicy.sameOffer("a",12,hash,"a",12,"bad")||
            LibraryPolicy.sameOffer("a",12,hash,"a",13,hash)||LibraryPolicy.sameOffer("a",12,hash,"b",12,hash))throw new AssertionError("recovery");
        if(!LibraryPolicy.validName("Ảnh 1.jpg")||LibraryPolicy.validName("../t")||LibraryPolicy.validName("a.pem")
            ||LibraryPolicy.validName("a?b")||LibraryPolicy.validName("a\u202eb"))throw new AssertionError("rename");
        for(int mask=0;mask<32;mask++)if(LibraryPolicy.backupAllowed((mask&1)>0,(mask&2)>0,(mask&4)>0,(mask&8)>0,(mask&16)>0)!=(mask==15))throw new AssertionError("backup conditions");
        if(!LibraryPolicy.backupFile("a.jpg","image/jpeg",100,1,true)||LibraryPolicy.backupFile(".env","text/plain",12,1,false)
            ||LibraryPolicy.backupFile("clip.mp4","video/mp4",50,1,true)||LibraryPolicy.backupFile("a.jpg","image/jpeg",1,0,true)
            ||LinkPolicy.pollMs(false,false,false,true)<=LinkPolicy.pollMs(false,false,false,false))throw new AssertionError("backup policy");
        if(!LibraryPolicy.matches("Hồ sơ.png","image/png","hỒ","image",false)
            ||LibraryPolicy.matches("movie.mp4","video/mp4","","image",false)
            ||LibraryPolicy.matches("doc.pdf","application/pdf","","any",true)
            ||!LibraryPolicy.matches("doc.pdf","application/pdf","","doc",false)
            ||LibraryPolicy.validQuery("","bad","any")||LibraryPolicy.validQuery("a\n","name","any"))throw new AssertionError("search");
        JSONObject item=new JSONObject().put("image",true).put("id",info[0]).put("name","Hồ sơ.png").put("dir",false);
        JSONObject page=new JSONObject().put("browser",2).put("trail",new org.json.JSONArray().put("Root").put("Photos")).put("scope","local").put("title","Photos").put("items",new org.json.JSONArray().put(item));
        byte[] bytes=page.toString().getBytes("UTF-8");
        p.post("catalog",p.key,new ByteArrayInputStream(bytes),bytes.length,"",null);
        String musicToken="abcdef0123456789abcdef0123456789";
        p.call("state",p.key,musicToken);
        System.out.println("catalog");input.readLine();
        JSONObject media=p.call("state",p.key,musicToken).getJSONObject("media");
        if(!musicToken.equals(media.getString("scope"))||!"next".equals(media.getString("op")))throw new AssertionError("media");
        if(!p.call("state",p.key,musicToken).isNull("media"))throw new AssertionError("replay");
        for(String op:new String[]{"query","ancestor","preview"}){
            JSONObject req=p.call("state",p.key,"").getJSONObject("library");
            if(!op.equals(req.getString("op")))throw new AssertionError(op);
            if(op.equals("query")&&(!"Hồ".equals(req.getString("query"))||!"size".equals(req.getString("sort"))||!"image".equals(req.getString("kind"))))throw new AssertionError("query");
            if(op.equals("ancestor")&&req.getInt("depth")!=0)throw new AssertionError("depth");
            if(op.equals("preview"))page.put("preview",new JSONObject().put("id",info[0]).put("jpeg","/9j/"));
            bytes=page.put("reply",req.getString("id")).toString().getBytes("UTF-8");
            p.post("catalog",p.key,new ByteArrayInputStream(bytes),bytes.length,"",null);
            System.out.println(op);input.readLine();
        }
        JSONObject cmd=p.call("state",p.key,"").getJSONObject("library");
        if(!"local".equals(cmd.getString("scope"))||!"get".equals(cmd.getString("op"))||!info[0].equals(cmd.getJSONArray("ids").getString(0)))throw new AssertionError("page");
        p.post("catalog",p.key,new ByteArrayInputStream("null".getBytes("UTF-8")),4,"",null);
        System.out.println("revoked");input.readLine();
        long begin=System.nanoTime();
        int offset=p.request("check",p.key,null,0,"",null,info).getInt("offset");
        if(offset!=0)throw new AssertionError("offset start");
        while(offset<sample.length){
            int len=Math.min(2097152,sample.length-offset);
            info[1]=""+offset;
            JSONObject result=p.request("push",p.key,new ByteArrayInputStream(sample,offset,len),len,"",null,info);
            offset+=len;if(result.getInt("offset")!=offset)throw new AssertionError("push offset");
            if(offset==4194304){
                System.out.println("restart-upload");p.address=input.readLine();
                p.key=p.call("resume",p.secret,"").getString("key");
                if(p.request("check",p.key,null,0,"",null,info).getInt("offset")!=offset)throw new AssertionError("resume offset");
            }
        }
        if(!p.request("check",p.key,null,0,"",null,info).getBoolean("done"))throw new AssertionError("repeat completion");
        long middle=System.nanoTime();
        JSONObject offer=p.call("state",p.key,"").getJSONArray("offers").getJSONObject(0);
        info[0]=offer.getString("id");
        if(!hash.equals(offer.getString("sha")))throw new AssertionError("hash");
        ByteArrayOutputStream result=new ByteArrayOutputStream();
        while(result.size()<sample.length){
            info[1]=""+result.size();
            p.request("pull",p.key,null,0,"",result,info);
            if(result.size()==2097152)p.key=p.call("resume",p.secret,"").getString("key");
        }
        if(!Arrays.equals(sample,result.toByteArray()))throw new AssertionError("download mismatch");
        System.err.println("12 MiB + 321 bytes HTTPS loopback: upload "+(middle-begin)/1000000+" ms; download "+(System.nanoTime()-middle)/1000000+" ms");
        System.out.println("OK");
    }
}