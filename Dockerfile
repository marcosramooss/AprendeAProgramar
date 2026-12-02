# syntax=docker/dockerfile:1

# 1) Frontend
FROM node:22-alpine AS web
WORKDIR /web
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# 2) Backend (incluye el frontend compilado como recursos estáticos)
FROM maven:3.9-eclipse-temurin-21 AS api
WORKDIR /api
COPY backend/pom.xml ./
RUN mvn -q -B dependency:go-offline
COPY backend/src ./src
COPY curso /curso
COPY --from=web /web/dist ./src/main/resources/static
RUN mvn -q -B package -DskipTests

# 3) Imagen final: necesita un JDK (no un JRE) para compilar el código de los alumnos
FROM eclipse-temurin:21-jdk
RUN useradd --system --create-home --uid 10001 app
WORKDIR /app
COPY --from=api /api/target/aprendeaprogramar.jar app.jar
USER app
ENV JAVA_OPTS="-XX:MaxRAMPercentage=50 -XX:+UseSerialGC"
EXPOSE 8080
ENTRYPOINT ["sh", "-c", "exec java $JAVA_OPTS -jar app.jar"]
