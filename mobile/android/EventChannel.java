package com.modozu.phonelink;

import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.security.*;
import java.util.*;
import java.util.concurrent.*;
import java.util.function.Consumer;
import javax.net.ssl.SSLSocket;
import org.json.JSONObject;

// Private RFC 6455 profile. One outstanding pulse, bounded unfragmented server events.
// A separate ticket-only socket carries AVC. It never uses the device secret for video.
final class EventChannel implements AutoCloseable {
    final String address,secret;
    final SSLSocket socket;
    final DataInputStream input;
    final DataOutputStream output;
    final SecureRandom random=new SecureRandom();
    final BlockingQueue<JSONObject> replies=new ArrayBlockingQueue<>(1);
    final JSONObject closed=new JSONObject();
    volatile boolean done;
    final Consumer<JSONObject> listener;
    EventChannel(Peer peer,Consumer<JSONObject> listener)throws Exception{
        this(peer,listener,null);
    }
    final boolean video;
    EventChannel(Peer peer,Consumer<JSONObject> listener,String ticket)throws Exception{
        video=ticket!=null;
        address=peer.address;secret=video?ticket:peer.secret;this.listener=listener;
        if(!Peer.endpoint(address)||!secret.matches(video?"[a-f0-9]{32}":"[a-f0-9]{64}"))throw new IOException("Invalid peer");
        String[] host=address.split(":");
        socket=(SSLSocket)peer.pinnedTLS().getSocketFactory().createSocket();
        try{
            socket.connect(new InetSocketAddress(host[0],Integer.parseInt(host[1])),3000);
            socket.setSoTimeout(4000);
            socket.startHandshake();
            socket.setTcpNoDelay(true);
            input=new DataInputStream(new BufferedInputStream(socket.getInputStream()));
            output=new DataOutputStream(new BufferedOutputStream(socket.getOutputStream()));
            byte[] nonce=new byte[16];random.nextBytes(nonce);
            String key=Base64.getEncoder().encodeToString(nonce);
            output.writeBytes("GET "+(video?"/screen/avc":"/events")+" HTTP/1.1\r\nHost: "+address+"\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: "+key+"\r\nSec-WebSocket-Version: 13\r\nX-Phone: "+secret+"\r\n\r\n");
            output.flush();
            StringBuilder headers=new StringBuilder();
            while(headers.length()<8192){
                headers.append((char)input.readUnsignedByte());
                int n=headers.length();
                if(n>=4&&headers.substring(n-4).equals("\r\n\r\n"))break;
            }
            String expected=Base64.getEncoder().encodeToString(MessageDigest.getInstance("SHA-1")
                .digest((key+"258EAFA5-E914-47DA-95CA-C5AB0DC85B11").getBytes(StandardCharsets.US_ASCII)));
            String response=headers.toString();
            if(!response.startsWith("HTTP/1.1 101 ")||!response.endsWith("\r\n\r\n")||
                !response.contains("\r\nSec-WebSocket-Accept: "+expected+"\r\n")||
                !response.toLowerCase(Locale.ROOT).contains("\r\nupgrade: websocket\r\n"))throw new IOException("WebSocket unavailable");
            socket.setSoTimeout(video?3500:145000);
            Thread reader=new Thread(this::read,"PhoneLink events");
            reader.setDaemon(true);reader.start();
        }catch(Exception failure){socket.close();throw failure;}
    }
    private synchronized void frame(int type,byte[] body)throws IOException{
        if(body.length>(video?1048576:65536)||done)throw new IOException("frame");
        output.writeByte(128|type);
        if(body.length<=125)output.writeByte(128|body.length);
        else if(body.length<=65535){output.writeByte(254);output.writeShort(body.length);}
        else {output.writeByte(255);output.writeLong(body.length);}
        byte[] mask=new byte[4];random.nextBytes(mask);output.write(mask);
        for(int i=0;i<body.length;i++)body[i]^=mask[i%4];
        output.write(body);output.flush();
    }
    private void read(){
        try{
            while(!done){
                int head=input.readUnsignedByte(),n=input.readUnsignedByte();
                if(head==136)break;
                if((head!=129&&head!=137&&head!=138)||n>126||(head!=129&&n>125))break;
                if(n==126)n=input.readUnsignedShort();
                if(n>8192)break;
                byte[] bytes=new byte[n];input.readFully(bytes);
                if(head==137){frame(10,bytes);continue;}
                if(head==138)continue;
                JSONObject msg=new JSONObject(new String(bytes,StandardCharsets.UTF_8));
                if(msg.optBoolean("ack")){if(!replies.offer(msg))break;}
                else listener.accept(msg);
            }
        }catch(Exception ignored){}finally{close();}
    }
    String sendVideo(byte[] packet)throws Exception{return videoReply(packet).getString("video");}
    JSONObject videoReply(byte[] packet)throws Exception{
        if(!video)throw new IOException("Not video");
        frame(2,packet);
        JSONObject reply=replies.poll(2200,TimeUnit.MILLISECONDS);
        if(reply==null||reply==closed)throw new IOException("Video lost");
        return reply;
    }
    JSONObject pulse(JSONObject payload)throws Exception{
        frame(1,payload.toString().getBytes(StandardCharsets.UTF_8));
        JSONObject reply=replies.poll(4,TimeUnit.SECONDS);
        if(reply==null||reply==closed)throw new IOException("WebSocket lost");
        return reply;
    }
    public void close(){
        if(done)return;
        done=true;
        replies.offer(closed);
        try{socket.close();}catch(IOException ignored){}
    }
}