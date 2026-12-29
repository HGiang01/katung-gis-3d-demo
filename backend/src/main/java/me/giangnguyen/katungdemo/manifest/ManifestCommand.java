package me.giangnguyen.katungdemo.manifest;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;

import java.nio.file.Path;
import java.util.List;

/** Handles --import-manifest=&lt;path&gt; and --activate=&lt;slug&gt;:&lt;version&gt;. */
@Component
public class ManifestCommand implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(ManifestCommand.class);
    private static final String IMPORT_OPTION = "import-manifest";
    private static final String ACTIVATE_OPTION = "activate";

    private final ManifestImporter manifestImporter;

    public ManifestCommand(ManifestImporter manifestImporter) {
        this.manifestImporter = manifestImporter;
    }

    /** Tells whether the application was started for one of these commands instead of as a web server. */
    public static boolean isRequested(ApplicationArguments arguments) {
        return arguments.containsOption(IMPORT_OPTION) || arguments.containsOption(ACTIVATE_OPTION);
    }

    @Override
    public void run(ApplicationArguments arguments) {
        if (arguments.containsOption(IMPORT_OPTION)) {
            String path = requireSingleValue(arguments, IMPORT_OPTION, "<path>");

            manifestImporter.importFrom(Path.of(path));
            log.info("Imported and activated {}", path);
        }

        if (arguments.containsOption(ACTIVATE_OPTION)) {
            String target = requireSingleValue(arguments, ACTIVATE_OPTION, "<slug>:<version>");
            String[] slugAndVersion = target.split(":");
            if (slugAndVersion.length != 2) {
                throw new IllegalArgumentException("Use --activate=<slug>:<version>, got " + target);
            }

            manifestImporter.activate(slugAndVersion[0], slugAndVersion[1]);
            log.info("Activated {}", target);
        }
    }

    private String requireSingleValue(ApplicationArguments arguments, String option, String format) {
        List<String> values = arguments.getOptionValues(option);
        if (values.size() != 1 || values.getFirst().isBlank()) {
            throw new IllegalArgumentException("Use --" + option + "=" + format);
        }

        return values.getFirst();
    }

}
