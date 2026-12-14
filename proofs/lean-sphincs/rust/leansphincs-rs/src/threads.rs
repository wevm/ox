#[cfg(feature = "std")]
pub fn available() -> usize {
    std::thread::available_parallelism().map_or(1, usize::from)
}

#[cfg(feature = "std")]
pub fn for_each<T: Send>(threads: usize, items: impl Iterator<Item = T> + Send, work: impl Fn(T) + Sync) {
    let items = std::sync::Mutex::new(items);
    let next = || items.lock().ok()?.next();
    let run = || {
        while let Some(item) = next() {
            work(item);
        }
    };
    std::thread::scope(|scope| {
        for _ in 1..threads {
            // Ignore spawn failures rather than panicking; remaining threads finish the work.
            let _ = std::thread::Builder::new().spawn_scoped(scope, run);
        }
        run();
    });
}

#[cfg(not(feature = "std"))]
pub const fn available() -> usize {
    1
}

#[cfg(not(feature = "std"))]
pub fn for_each<T>(_threads: usize, items: impl Iterator<Item = T>, work: impl Fn(T)) {
    items.for_each(work);
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn every_item_is_worked_on_once() {
        for threads in [1, 2, 7, available()] {
            let mut items = [0; 1000];
            for_each(threads, items.iter_mut().enumerate(), |(i, item)| *item += i + 1);
            assert!(
                items.iter().enumerate().all(|(i, item)| *item == i + 1),
                "{threads} threads"
            );
        }
    }
}
