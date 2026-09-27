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
COPY --from=build /app/backend/target/*.jar app.jar
# Expose the standard Spring Boot port
EXPOSE 8080
# Run the jar file
ENTRYPOINT ["java","-jar","/app/app.jar"]
