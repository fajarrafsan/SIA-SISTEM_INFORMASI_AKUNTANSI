# ---- Tahap 1: build jar dengan Maven + JDK 17 -------------------------------
FROM maven:3.9-eclipse-temurin-17 AS build
WORKDIR /app

# Unduh dependensi lebih dulu agar layer ini ter-cache saat src tidak berubah
COPY pom.xml .
RUN mvn -q -e dependency:go-offline

COPY src ./src
RUN mvn -q package -DskipTests

# ---- Tahap 2: image ringan hanya berisi JRE ----------------------------------
FROM eclipse-temurin:17-jre-alpine
WORKDIR /app

# Jalankan sebagai user non-root
RUN addgroup -S aplikasi && adduser -S aplikasi -G aplikasi
USER aplikasi

COPY --from=build /app/target/*.jar app.jar

EXPOSE 8080
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=75", "-jar", "app.jar"]
