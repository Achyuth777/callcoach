# Build: docker build -t callcoach-backend backend
# Run with DB_URL, DB_USERNAME, DB_PASSWORD, GEMINI_API_KEY, ALLOWED_ORIGINS, CORS_ALLOWED_ORIGINS (see .env.example).
# Health check path for the host: /actuator/health (503 while the database is unreachable).
FROM eclipse-temurin:17-jdk AS build
WORKDIR /app
COPY .mvn .mvn
COPY mvnw pom.xml ./
RUN chmod +x mvnw && ./mvnw -B -q dependency:go-offline
COPY src src
RUN ./mvnw -B -q package -DskipTests

FROM eclipse-temurin:17-jre
RUN useradd --system --uid 10001 callcoach
WORKDIR /app
COPY --from=build /app/target/*.jar app.jar
USER callcoach
ENV SPRING_PROFILES_ACTIVE=prod JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=75 -XX:+ExitOnOutOfMemoryError"
# The app listens on $PORT when the host sets it, otherwise 8080.
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "app.jar"]
