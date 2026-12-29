package me.giangnguyen.katungdemo;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;

@SpringBootTest
@Import(PostgisTestConfiguration.class)
class BackendApplicationTests {

    @Test
    void contextLoads() {
    }

}
