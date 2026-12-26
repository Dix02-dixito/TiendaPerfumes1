
# syntax=docker/dockerfile:1
FROM maven:3.9.16-eclipse-temurin-21 AS build

WORKDIR /src

COPY pom.xml mvnw ./
COPY .mvn .mvn
COPY src src

RUN mvn -B -ntp -DskipTests package

FROM eclipse-temurin:21-jre-jammy

WORKDIR /app

RUN groupadd --gid 10001 decanly && \
    useradd --uid 10001 --gid decanly --no-create-home decanly

COPY --from=build --chown=decanly:decanly \
    /src/target/Decanly-0.0.1-SNAPSHOT.war /app/app.war

USER 10001:10001

ENV PORT=8080 SPRING_PROFILES_ACTIVE=prod

EXPOSE 8080

ENTRYPOINT ["java", "-XX:MaxRAMPercentage=75", "-jar", "/app/app.war"]
