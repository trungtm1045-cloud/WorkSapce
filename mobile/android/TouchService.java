package com.modozu.phonelink;

import android.accessibilityservice.AccessibilityService;
import android.accessibilityservice.GestureDescription;
import android.app.KeyguardManager;
import android.graphics.Path;
import android.os.PowerManager;
import android.os.SystemClock;
import android.util.DisplayMetrics;
import android.view.WindowManager;
import android.view.accessibility.AccessibilityEvent;

// No view tree, text, keystrokes, global actions or automation.
public final class TouchService extends AccessibilityService {
    static volatile TouchService instance;
    volatile TouchGate gate;
    protected void onServiceConnected(){instance=this;}
    public void onAccessibilityEvent(AccessibilityEvent event){
        TouchGate current=gate;
        if(current!=null&&event.getEventType()==AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED)
            current.window(String.valueOf(event.getPackageName()));
    }
    public void onInterrupt(){if(gate!=null)gate.revoke();}
    public boolean onUnbind(android.content.Intent intent){
        onInterrupt();gate=null;
        if(instance==this)instance=null;
        return super.onUnbind(intent);
    }
    public void onDestroy(){
        onInterrupt();if(instance==this)instance=null;super.onDestroy();
    }
    void apply(TouchGate expected,int[] g,long sent,int rotation){
        if(instance!=this||gate!=expected||!ScreenService.active||
            !expected.accepts(g,SystemClock.elapsedRealtime()-sent))return;
        if(getSystemService(KeyguardManager.class).isKeyguardLocked()||
            !getSystemService(PowerManager.class).isInteractive()){expected.revoke();return;}
        android.view.Display display=getSystemService(WindowManager.class).getDefaultDisplay();
        if(display.getRotation()!=rotation)return;
        DisplayMetrics m=new DisplayMetrics();display.getRealMetrics(m);
        float x=m.widthPixels/10000f,y=m.heightPixels/10000f;
        // Exclude status and navigation edges.
        if(Math.min(g[2],g[4])*y<32*m.density||Math.max(g[2],g[4])*y>m.heightPixels-52*m.density||
           Math.min(g[1],g[3])*x<16*m.density||Math.max(g[1],g[3])*x>m.widthPixels-16*m.density)return;
        Path p=new Path();p.moveTo(g[1]*x,g[2]*y);
        if(g[1]!=g[3]||g[2]!=g[4])p.lineTo(g[3]*x,g[4]*y);
        try{
            GestureDescription stroke=new GestureDescription.Builder()
                .addStroke(new GestureDescription.StrokeDescription(p,0,g[5])).build();
            if(!dispatchGesture(stroke,null,null))expected.revoke();
        }catch(RuntimeException e){expected.revoke();}
    }
}