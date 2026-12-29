package me.giangnguyen.katungdemo;

import me.giangnguyen.katungdemo.manifest.ManifestCommand;
import org.springframework.boot.DefaultApplicationArguments;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.WebApplicationType;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@SpringBootApplication
public class BackendApplication {

    public static void main(String[] args) {
        SpringApplication application = new SpringApplication(BackendApplication.class);

        // without a web server the process ends as soon as the command has finished
        if (ManifestCommand.isRequested(new DefaultApplicationArguments(args))) {
            application.setWebApplicationType(WebApplicationType.NONE);
        }

        application.run(args);
    }

}
