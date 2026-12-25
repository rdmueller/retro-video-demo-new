package cfp;

import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Clock;
import java.time.ZoneOffset;
import java.time.ZonedDateTime;
import java.util.HashMap;
import java.util.concurrent.Executors;

/** Arguments, all optional: data directory, outbox directory, port. */
public class Main {
    public static void main(String[] args) throws IOException {
        var server = start(Path.of(args.length > 0 ? args[0] : "data"),
                Path.of(args.length > 1 ? args[1] : "outbox"),
                args.length > 2 ? Integer.parseInt(args[2]) : 8080);
        System.out.println("Listening on http://127.0.0.1:" + server.getAddress().getPort());
    }

    static HttpServer start(Path data, Path outbox, int port) throws IOException {
        // BR-15: seconds a client has to send its request; read when the server class is first loaded.
        System.setProperty("sun.net.httpserver.maxReqTime", "10");
        var properties = SafeFiles.load(data.resolve("conference.properties"));
        var conference = new Conference(ZonedDateTime.parse(properties.getProperty("deadline")),
                properties.getProperty("committeeAddress"));
        var hashes = new HashMap<String, String>();
        SafeFiles.load(data.resolve("tokens.properties"))
                .forEach((speaker, hash) -> hashes.put((String) speaker, (String) hash));

        var talks = new FileTalks(data.resolve("talks"));
        var requests = new FileChangeRequests(Files.createDirectories(data.resolve("requests")), talks);
        var clock = Clock.systemUTC();
        var mailer = new OutboxMailer(Files.createDirectories(outbox), clock);
        var endpoint = new AbstractEndpoint(new Tokens(hashes),
                receivedAt -> new ChangeAbstract(talks, requests, mailer, conference,
                        Clock.fixed(receivedAt, ZoneOffset.UTC)),
                clock);

        var server = HttpServer.create(new InetSocketAddress("127.0.0.1", port), 0);
        server.createContext("/", endpoint);
        server.setExecutor(Executors.newVirtualThreadPerTaskExecutor());
        server.start();
        return server;
    }
}
