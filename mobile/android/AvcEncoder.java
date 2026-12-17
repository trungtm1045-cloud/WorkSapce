package com.modozu.phonelink;

import android.media.*;
import android.os.*;
import android.view.Surface;
import java.io.IOException;
import java.nio.ByteBuffer;

// Surface input keeps screen pixels out of the Java heap. Only encoded bytes cross JNI.
final class AvcEncoder implements AutoCloseable {
    static final String MIME="video/avc";
    final MediaCodec codec;
    final AvcPolicy policy;
    final MediaCodec.BufferInfo info=new MediaCodec.BufferInfo();
    Surface surface;
    byte[] config=new byte[0];
    boolean hardware,key;
    long waiting;

    static MediaCodec create(int w,int h)throws IOException{
        if(Build.VERSION.SDK_INT>=29){
            for(MediaCodecInfo i:new MediaCodecList(MediaCodecList.REGULAR_CODECS).getCodecInfos()){
                if(!i.isEncoder()||!i.isHardwareAccelerated())continue;
                try{
                    MediaCodecInfo.CodecCapabilities caps=i.getCapabilitiesForType(MIME);
                    if(!caps.getVideoCapabilities().areSizeAndRateSupported(w,h,30))continue;
                    for(int c:caps.colorFormats)if(c==MediaCodecInfo.CodecCapabilities.COLOR_FormatSurface)
                        return MediaCodec.createByCodecName(i.getName());
                }catch(IllegalArgumentException|IOException ignored){}
            }
        }
        return MediaCodec.createEncoderByType(MIME);
    }
    AvcEncoder(int w,int h,AvcPolicy policy)throws IOException{
        this.policy=policy;
        codec=create(w,h);
        try{
            hardware=Build.VERSION.SDK_INT>=29&&codec.getCodecInfo().isHardwareAccelerated();
            MediaFormat f=MediaFormat.createVideoFormat(MIME,w,h);
            f.setInteger(MediaFormat.KEY_COLOR_FORMAT,MediaCodecInfo.CodecCapabilities.COLOR_FormatSurface);
            f.setInteger(MediaFormat.KEY_PROFILE,MediaCodecInfo.CodecProfileLevel.AVCProfileBaseline);
            f.setInteger(MediaFormat.KEY_BIT_RATE,policy.rate);
            f.setInteger(MediaFormat.KEY_FRAME_RATE,policy.fps());
            f.setInteger(MediaFormat.KEY_I_FRAME_INTERVAL,1);
            f.setLong(MediaFormat.KEY_REPEAT_PREVIOUS_FRAME_AFTER,250000L);
            if(Build.VERSION.SDK_INT>=29){
                f.setFloat(MediaFormat.KEY_MAX_FPS_TO_ENCODER,policy.fps());
                f.setInteger(MediaFormat.KEY_MAX_B_FRAMES,0);
            }
            codec.configure(f,null,null,MediaCodec.CONFIGURE_FLAG_ENCODE);
            surface=codec.createInputSurface();
            codec.start();
            waiting=SystemClock.elapsedRealtime();
        }catch(RuntimeException e){close();throw e;}
    }
    byte[] next()throws IOException{
        if(waiting!=0&&SystemClock.elapsedRealtime()-waiting>1800)throw new IOException("No IDR");
        int index=codec.dequeueOutputBuffer(info,0);
        if(index==MediaCodec.INFO_OUTPUT_FORMAT_CHANGED){
            MediaFormat f=codec.getOutputFormat();
            config=new byte[0];
            for(String name:new String[]{"csd-0","csd-1"}){
                ByteBuffer part=f.getByteBuffer(name);
                if(part!=null)config=AvcPolicy.join(config,AvcPolicy.annexB(part));
            }
        }
        if(index<0)return null;
        try{
            if((info.flags&MediaCodec.BUFFER_FLAG_END_OF_STREAM)!=0)throw new IOException();
            if(info.size==0)return null;
            ByteBuffer buffer=codec.getOutputBuffer(index);
            buffer.limit(info.offset+info.size);buffer.position(info.offset);
            if((info.flags&MediaCodec.BUFFER_FLAG_CODEC_CONFIG)!=0){
                if(config.length==0)config=AvcPolicy.annexB(buffer);
                return null;
            }
            key=(info.flags&MediaCodec.BUFFER_FLAG_KEY_FRAME)!=0;
            if(waiting!=0&&!key)return null;
            byte[] data=AvcPolicy.annexB(buffer);
            if(!key)return data;
            waiting=0;
            return AvcPolicy.join(config,data);
        }finally{codec.releaseOutputBuffer(index,false);}
    }
    void feedback(String status,int ms){
        Bundle params=new Bundle();
        if("key".equals(status)&&waiting==0){
            waiting=SystemClock.elapsedRealtime();
            params.putInt(MediaCodec.PARAMETER_KEY_REQUEST_SYNC_FRAME,0);
        }
        if(policy.adjust(ms,!"ok".equals(status)))params.putInt(MediaCodec.PARAMETER_KEY_VIDEO_BITRATE,policy.rate);
        if(!params.isEmpty())codec.setParameters(params);
    }
    public void close(){
        try{codec.release();}catch(RuntimeException ignored){}
        if(surface!=null)surface.release();
    }
}
