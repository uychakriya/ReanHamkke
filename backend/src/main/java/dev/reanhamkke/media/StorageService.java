package dev.reanhamkke.media;

import java.io.InputStream;

/** Object storage abstraction. The database stores only the returned key. */
public interface StorageService {
    void put(String key, InputStream data, long size, String contentType);
    void delete(String key);
    String publicUrl(String key);
}
