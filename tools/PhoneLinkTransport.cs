// Local experiment only. Run with .NET 11 SDK. No pairing data, no external interfaces.
using System.Diagnostics;
using System.Net;
using System.Net.Quic;
using System.Net.Security;
using System.Net.Sockets;
using System.Security.Cryptography;
using System.Security.Cryptography.X509Certificates;
using System.Security.Authentication;

if(!QuicListener.IsSupported||!QuicConnection.IsSupported) throw new PlatformNotSupportedException("QUIC unavailable");
using var timeout=new CancellationTokenSource(TimeSpan.FromSeconds(45));
var ct=timeout.Token;
using var key=RSA.Create(2048);
var req=new CertificateRequest("CN=localhost",key,HashAlgorithmName.SHA256,RSASignaturePadding.Pkcs1);
using var temp=req.CreateSelfSigned(DateTimeOffset.UtcNow.AddMinutes(-1),DateTimeOffset.UtcNow.AddHours(1));
// Import without PersistKeySet so Windows Schannel can access the temporary key.
using var cert=X509CertificateLoader.LoadPkcs12(temp.Export(X509ContentType.Pfx),null,X509KeyStorageFlags.UserKeySet);
List<SslApplicationProtocol> alpn=[new("pl-benchmark")];
var server=new SslServerAuthenticationOptions { ServerCertificate=cert,ApplicationProtocols=alpn,EnabledSslProtocols=SslProtocols.Tls13 };
var client=new SslClientAuthenticationOptions {TargetHost="localhost",ApplicationProtocols=alpn,EnabledSslProtocols=SslProtocols.Tls13,
    RemoteCertificateValidationCallback=(_,remote,_,_)=>remote!=null&&remote.GetRawCertData().AsSpan().SequenceEqual(cert.RawData)};
var message=RandomNumberGenerator.GetBytes(65536);
const int warmup=5,samples=100;
async Task Serve(Stream stream){
    byte[] buffer=new byte[message.Length],ack=[1];
    for(int i=0;i<warmup+samples;i++){
        await stream.ReadExactlyAsync(buffer,ct);
        if(!buffer.AsSpan().SequenceEqual(message))throw new IOException("Payload mismatch");
        await stream.WriteAsync(ack,ct);
    }
}
async Task Run(string name,Stream writer,Stream reader){
    var responder=Serve(reader);
    byte[] ack=new byte[1];
    List<double> ms=[];
    for(int i=0;i<warmup+samples;i++){
        var start=Stopwatch.GetTimestamp();
        await writer.WriteAsync(message,ct);
        await writer.ReadExactlyAsync(ack,ct);
        if(ack[0]!=1)throw new IOException("ACK");
        if(i>=warmup)ms.Add(Stopwatch.GetElapsedTime(start).TotalMilliseconds);
    }
    await responder;
    ms.Sort();
    Console.WriteLine($"{name} 64 KiB x {samples}, median {ms[49]:F3} ms, p95 {ms[94]:F3} ms");
}
using(var tcp=new TcpListener(IPAddress.Loopback,0)){
    tcp.Start();
    using var first=new TcpClient{NoDelay=true};
    await first.ConnectAsync((IPEndPoint)tcp.LocalEndpoint,ct);
    using var second=await tcp.AcceptTcpClientAsync(ct);
    second.NoDelay=true;
    using var sender=new SslStream(first.GetStream());
    using var receiver=new SslStream(second.GetStream());
    await Task.WhenAll(receiver.AuthenticateAsServerAsync(server,ct),sender.AuthenticateAsClientAsync(client,ct));
    await Run("TCP/TLS",sender,receiver);
}
await using var listener=await QuicListener.ListenAsync(new QuicListenerOptions{
    ListenEndPoint=new IPEndPoint(IPAddress.Loopback,0),ApplicationProtocols=alpn,
    ConnectionOptionsCallback=(_,_,_)=>ValueTask.FromResult(new QuicServerConnectionOptions{
        DefaultStreamErrorCode=0,DefaultCloseErrorCode=0,MaxInboundBidirectionalStreams=1,ServerAuthenticationOptions=server})},ct);
var connecting=QuicConnection.ConnectAsync(new QuicClientConnectionOptions{
    RemoteEndPoint=listener.LocalEndPoint,DefaultStreamErrorCode=0,DefaultCloseErrorCode=0,ClientAuthenticationOptions=client},ct);
await using var remote=await listener.AcceptConnectionAsync(ct);
await using var local=await connecting;
await using var output=await local.OpenOutboundStreamAsync(QuicStreamType.Bidirectional,ct);
await output.WriteAsync(new byte[]{0},ct);
await using var input=await remote.AcceptInboundStreamAsync(ct);
await input.ReadExactlyAsync(new byte[1],ct);
await Run("QUIC",output,input);
output.CompleteWrites();
input.CompleteWrites();
