FROM eclipse-temurin:21-jre-jammy

RUN apt-get update && apt-get install -y --no-install-recommends curl zstd \
    && rm -rf /var/lib/apt/lists/* \
    && useradd --create-home photon \
    && install -d -o photon -g photon /data

ADD --checksum=sha256:a89707c0045e4807b2a1180e132e68e108d998709f48b6c94b98a6e281f571a5 --chmod=0644 https://github.com/komoot/photon/releases/download/1.3.0/photon-1.3.0.jar /opt/photon.jar
COPY start.sh /opt/start.sh
USER photon
WORKDIR /data
ENV JAVA_TOOL_OPTIONS="-XX:ActiveProcessorCount=4"
HEALTHCHECK --interval=15s --timeout=5s --start-period=20m --retries=8 \
    CMD curl -fsS http://127.0.0.1:2322/status || exit 1
ENTRYPOINT ["bash", "/opt/start.sh"]
