# Build stage
FROM maven:3.9.6-eclipse-temurin-21 AS build
WORKDIR /app/backend

# Pre-fetch dependencies to leverage Docker layer caching
COPY backend/pom.xml .
RUN mvn dependency:resolve -B

# Copy source code and build application
COPY backend/src ./src
RUN mvn clean package -DskipTests

# Run stage
FROM eclipse-temurin:21-jdk-alpine
WORKDIR /app
# Copy the built jar from the build stage
COPY --from=build /app/backend/target/*.jar /app/app.jar

# Expose ports for Render port detection
EXPOSE 8080 10000

# Run the jar file binding to Render's default port 10000 (or $PORT if set) and 0.0.0.0
ENTRYPOINT ["sh", "-c", "java -Dserver.port=${PORT:-10000} -Dserver.address=0.0.0.0 -jar /app/app.jar"]
