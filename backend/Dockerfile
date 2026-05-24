# ─── Stage 1: Build ──────────────────────────────────────────────────
# Use Maven + JDK image to compile and package the app into a fat JAR.
# This stage's image is large — we discard it at the end.
FROM eclipse-temurin:21-jdk AS build

WORKDIR /app

# Copy the Maven wrapper first so this layer is cached unless mvnw changes
COPY mvnw .
COPY .mvn .mvn
RUN chmod +x mvnw

# Copy pom.xml and pre-download dependencies (layer cache trick:
# rebuilding code doesn't re-download every Maven dep)
COPY pom.xml .
RUN ./mvnw dependency:go-offline -B

# Now copy source and build the JAR (skip tests for faster image builds —
# CI should run them separately)
COPY src src
RUN ./mvnw clean package -DskipTests -B

# ─── Stage 2: Runtime ────────────────────────────────────────────────
# Use a slim JRE image — no Maven, no source, no JDK. Much smaller (~200 MB
# vs ~600 MB).
FROM eclipse-temurin:21-jre

WORKDIR /app

# Copy ONLY the built JAR from the build stage
COPY --from=build /app/target/*.jar app.jar

# Spring Boot listens on 8080 by default
EXPOSE 8080

# Run the JAR. Container env vars (DB_URL etc.) override application.yml defaults.
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
