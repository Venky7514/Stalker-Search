use crate::models::RawSearchResult;
use std::{collections::HashMap, fs, path::PathBuf};

/// Results never leave this scan. Only an explicit clear removes legacy files.
#[derive(Default)]
pub struct QueryCache(HashMap<String, Vec<RawSearchResult>>);

impl QueryCache {
    pub fn cache_path() -> Option<PathBuf> {
        let base = dirs::home_dir().or_else(dirs::cache_dir)?;
        Some(base.join(".stalker-search").join("query_cache.json"))
    }

    pub fn purge_disk() -> std::io::Result<bool> {
        let path = Self::cache_path()
            .ok_or_else(|| std::io::Error::other("Cannot locate the cache folder"))?;
        match fs::remove_file(path) {
            Ok(()) => Ok(true),
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(false),
            Err(e) => Err(e),
        }
    }

    pub fn get(&self, key: &str) -> Option<Vec<RawSearchResult>> {
        self.0.get(key).cloned()
    }
    pub fn insert(&mut self, key: String, results: Vec<RawSearchResult>) {
        self.0.insert(key, results);
    }
}
