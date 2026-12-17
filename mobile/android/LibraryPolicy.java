package com.modozu.phonelink;
import java.util.Locale;
final class LibraryPolicy {
    private static final java.util.regex.Pattern INVALID=java.util.regex.Pattern.compile("[\\p{Cc}\\p{Cf}/\\\\:]");
    private static final java.util.regex.Pattern PRIVATE=java.util.regex.Pattern.compile("credentials|credentials[.]json|secrets[.]json|secret[.]txt|node_modules|target|.*\\.(pfx|pem|key|p12|jks|keystore|dpapi|kdbx|ppk|pk8)|id_(rsa|dsa|ecdsa|ed25519).*");
    private static final java.util.regex.Pattern DOCUMENT=java.util.regex.Pattern.compile("application/(pdf|json|xml|msword|rtf|vnd\\.(ms-|openxmlformats|oasis).*)");
    static java.util.Set<String> scopedMarkers(java.util.Set<String> keys,String scope){
        java.util.Set<String> result=new java.util.HashSet<>();
        for(String key:keys)if(key.startsWith(scope))result.add(key);
        return result;
    }
    static boolean validReceipt(long total,long reported,boolean done){
        return total>=0&&reported>=0&&reported<=total&&done==(reported==total);
    }
    static boolean validName(String name){
        return visible(name)&&name.equals(name.trim())&&!name.endsWith(".")&&!name.matches(".*[<>|?*\"].*")
            &&!name.matches("(?s).*\\p{Cf}.*")&&name.getBytes(java.nio.charset.StandardCharsets.UTF_8).length<=240;
    }
    static boolean backupAllowed(boolean enabled,boolean authorized,boolean wifi,boolean charging,boolean saver){
        return enabled&&authorized&&wifi&&charging&&!saver;
    }
    static boolean backupFile(String name,String mime,long size,long modified,boolean photos){
        return visible(name)&&mime!=null&&(!photos||mime.startsWith("image/"))
            &&!mime.equals("vnd.android.document/directory")&&size>0&&size<=512L*1024*1024&&modified>0;
    }
    static boolean validQuery(String query,String sort,String kind){
        return query.length()<=100&&!query.matches("(?s).*\\p{Cc}.*")
            &&sort.matches("name|recent|size|type")&&kind.matches("any|image|video|doc");
    }
    static boolean matches(String name,String type,String query,String kind,boolean gallery){
        if(!name.toLowerCase(Locale.ROOT).contains(query.toLowerCase(Locale.ROOT)))return false;
        boolean image=type.startsWith("image/"),video=type.startsWith("video/");
        switch(kind){
            case "image":return image;
            case "video":return video;
            case "doc":return type.startsWith("text/")||DOCUMENT.matcher(type).matches();
            default:return !gallery||image||video;
        }
    }
    static boolean visible(String name){
        return name!=null&&!name.isEmpty()&&name.length()<=255&&!name.startsWith(".")
            &&!INVALID.matcher(name).find()
            &&!PRIVATE.matcher(name.toLowerCase(Locale.ROOT)).matches();
    }
    static boolean canTransfer(boolean foreground,boolean opted,boolean service,boolean sameDevice,boolean notifications){
        return foreground||(opted&&service&&sameDevice&&notifications);
    }
    static boolean validPartial(long size,long offset,long length,boolean down){
        return size>=0&&size<=512L*1024*1024&&offset>=0&&offset<=size&&(down?length>=offset&&length<=size:length==size);
    }
    static boolean sameOffer(String name,long size,String hash,String other,long bytes,String sha){
        return hash!=null&&hash.matches("[a-f0-9]{64}")&&hash.equals(sha)&&size==bytes&&name!=null&&name.equals(other);
    }
}