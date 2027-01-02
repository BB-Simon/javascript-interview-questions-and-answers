function createStorage(storage, namespace) {
  const key = (name) => `${namespace}:${name}`;

  return {
    get: (name, fallback) => {
      try {
        const data = storage.getItem(key(name));
        return data !== null ? JSON.parse(data) : fallback;
      } catch {
        return fallback;
      }
    },
    set: (name, value) => {
      try {
        storage.setItem(key(name), JSON.stringify(value));
        return true;
      } catch (err) {
        console.warn(`Failed to set ${key(name)} in storage`, err.name);
        return false;
      }
    },
    remove: (name) => {
      storage.removeItem(key(name));
    },
  };
}

// Usage
store = createStorage(localStorage, "theme");
store.set("theme", "dark");
store.get("theme", "light"); // returns 'dark'
store.remove("theme");
