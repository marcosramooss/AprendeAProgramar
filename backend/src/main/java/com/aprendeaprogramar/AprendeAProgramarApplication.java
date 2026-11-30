package com.aprendeaprogramar;

import java.awt.Desktop;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.net.URI;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;
import org.springframework.context.ApplicationListener;

@SpringBootApplication
@ConfigurationPropertiesScan
public class AprendeAProgramarApplication {

    /** En la versión instalable se arranca con -Dapp.open-browser=true para abrir el navegador. */
    private static final boolean OPEN_BROWSER = Boolean.getBoolean("app.open-browser");

    public static void main(String[] args) {
        int port = Integer.getInteger("server.port", 8080);
        if (OPEN_BROWSER && portInUse(port)) {
            // Ya estaba abierta: solo mostramos la página.
            openBrowser("http://localhost:" + port);
            return;
        }
        SpringApplication app = new SpringApplication(AprendeAProgramarApplication.class);
        if (OPEN_BROWSER) {
            app.setHeadless(false);
            app.addListeners((ApplicationListener<ApplicationReadyEvent>) event -> {
                String url = "http://localhost:" + event.getApplicationContext().getEnvironment()
                        .getProperty("local.server.port", String.valueOf(port));
                System.out.println();
                System.out.println("  AprendeAProgramar está en marcha en " + url);
                System.out.println("  Cierra esta ventana para salir.");
                System.out.println();
                openBrowser(url);
            });
        }
        app.run(args);
    }

    private static boolean portInUse(int port) {
        try (Socket s = new Socket()) {
            s.connect(new InetSocketAddress("localhost", port), 300);
            return true;
        } catch (IOException e) {
            return false;
        }
    }

    private static void openBrowser(String url) {
        try {
            if (Desktop.isDesktopSupported() && Desktop.getDesktop().isSupported(Desktop.Action.BROWSE)) {
                Desktop.getDesktop().browse(URI.create(url));
                return;
            }
            String os = System.getProperty("os.name").toLowerCase();
            String[] cmd = os.contains("win") ? new String[] {"rundll32", "url.dll,FileProtocolHandler", url}
                    : os.contains("mac") ? new String[] {"open", url} : new String[] {"xdg-open", url};
            new ProcessBuilder(cmd).start();
        } catch (IOException | RuntimeException e) {
            System.out.println("  Abre " + url + " en tu navegador.");
        }
    }
}
