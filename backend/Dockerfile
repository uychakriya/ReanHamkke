# syntax=docker/dockerfile:1
FROM eclipse-temurin:21-jdk AS build
WORKDIR /src
COPY .mvn .mvn
COPY mvnw pom.xml ./
# maven.config only relocates the build dir for checkouts whose path contains ':'; not needed in the container.
RUN rm -f .mvn/maven.config && chmod +x mvnw && ./mvnw -q -B dependency:go-offline
COPY src src
RUN ./mvnw -q -B -DskipTests package && cp target/reanhamkke-backend-*.jar /src/app.jar

FROM eclipse-temurin:21-jre
WORKDIR /app
RUN useradd --system --uid 10001 app && mkdir -p /app/storage && chown app /app/storage
COPY --from=build /src/app.jar /app/app.jar
USER app
ENV STORAGE_LOCAL_DIR=/app/storage
EXPOSE 8080
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=75", "-jar", "/app/app.jar"]
