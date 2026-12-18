# The whole game in one image: the Angular client is packed into the Spring Boot jar, which runs
# next to mazes/ and hard-seeds.txt (see README, "Deploying online").

# 1. Build the client.
FROM node:24-bookworm-slim AS client
WORKDIR /app/client
COPY client/package.json client/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY client/ ./
RUN npx ng build

# 2. Build the server jar, with the client inside it (the pom picks up ../client/dist).
FROM eclipse-temurin:21-jdk AS server
WORKDIR /app/server
COPY server/.mvn .mvn
COPY server/mvnw server/pom.xml ./
COPY server/src src
COPY --from=client /app/client/dist /app/client/dist
RUN sh mvnw -q -B package -DskipTests

# 3. Run it.
FROM eclipse-temurin:21-jre
WORKDIR /app
COPY --from=server /app/server/target/labyrinth.jar labyrinth.jar
COPY server/mazes mazes
COPY server/hard-seeds.txt hard-seeds.txt
# Free hosting plans give 256 MB (Back4App) to 512 MB (Render) of memory: these settings fit in
# 256 MB (tested with docker run -m 256m --cpus 0.25). A host can override JAVA_OPTS.
ENV JAVA_OPTS="-Xmx150m -Xss512k -XX:+UseSerialGC -XX:MaxMetaspaceSize=96m -XX:ReservedCodeCacheSize=32m -XX:TieredStopAtLevel=1"
# The host says which port to listen on through PORT (see application.properties).
EXPOSE 8080
CMD ["sh", "-c", "exec java $JAVA_OPTS -jar labyrinth.jar"]
