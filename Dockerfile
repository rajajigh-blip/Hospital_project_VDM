# Build stage (Lightweight Alpine image: ~150MB instead of 600MB)
FROM maven:3.9.6-eclipse-temurin-21-alpine AS build
WORKDIR /app

# Copy pom.xml and source code
COPY backend/pom.xml ./
COPY backend/src ./src

# Build the jar in one fast parallel pass, skipping all test compilation
RUN mvn package -DskipTests -Dmaven.test.skip=true -T 1C

# Run stage (Lightweight JRE Alpine image: ~80MB instead of 350MB)
FROM eclipse-temurin:21-jre-alpine
WORKDIR /app

# Copy the built jar
COPY --from=build /app/target/*.jar /app/app.jar

# Expose Render's default port 10000 and standard 8080
EXPOSE 10000 8080

# Run the Spring Boot application (reads PORT=10000 and server.address=0.0.0.0 from application.properties)
ENTRYPOINT ["java", "-Xmx384m", "-jar", "/app/app.jar"]
