# Build stage (Lightweight Alpine image: ~150MB instead of 600MB)
FROM maven:3.9.6-eclipse-temurin-21-alpine AS build
WORKDIR /app

# Copy pom.xml and source code
COPY backend/pom.xml ./
COPY backend/src ./src

# Build the jar in one fast parallel pass, skipping all test compilation
RUN mvn clean package -DskipTests -Dmaven.test.skip=true -T 1C

# Run stage (Lightweight JRE Alpine image: ~80MB instead of 350MB)
FROM eclipse-temurin:21-jre-alpine
WORKDIR /app

# Copy the built jar
COPY --from=build /app/target/app.jar /app/app.jar

# Render dynamic port binding: single EXPOSE port
ENV PORT=10000
EXPOSE 10000

# Explicitly pass PORT and 0.0.0.0 via shell execution so JVM binds to Render's port immediately
ENTRYPOINT ["sh", "-c", "java -Dserver.port=${PORT:-10000} -Dserver.address=0.0.0.0 -Xmx384m -jar /app/app.jar"]
