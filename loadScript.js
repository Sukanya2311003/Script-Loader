
// Fake loader (given)

function fakeLoad(url, cb) {
  const t = Math.floor(Math.random() * 100) + 50;
  setTimeout(() => cb(Math.random() > 0.3), t);
}

// main function
function loadscript(requests, maxConcurrency, retryLimit, callback) {
  // graph: stores unique tasks (id -> task)
  // indegree: number of dependencies for each task
  // dependencies: reverse mapping (task -> dependents)
  const graph = new Map();
  const indegree = new Map();
  const dependencies = new Map();

  // Deduplicate
  for (let req of requests) {
    if (!graph.has(req.id)) {
      graph.set(req.id, {
        ...req,
        dependencies: req.dependencies || [],
      });
      indegree.set(req.id, 0);
      dependencies.set(req.id, []);
    }
  }

  // Build graph-graph stores unique tasks (id -> task), indegree: number of dependencies for each task, dependencies: reverse mapping (task -> dependents)
  for (let request of graph.values()) {
    for (let dep of request.dependencies) {
      if (!graph.has(dep)) continue;

      indegree.set(request.id, indegree.get(request.id) + 1);
      dependencies.get(dep).push(request.id);
    }
  }

  // Ready queue-Tasks with no dependencies are ready to run
  let readyQueue = [];
  for (let [id, deg] of indegree) {
    if (deg === 0) readyQueue.push(graph.get(id));
  }
  //Sort ready tasks by priority (higher priority first)
  const q = () => {
    readyQueue.sort((a, b) => b.priority - a.priority);
  };
  q();

  let active = 0;
  let successCount = [];
  let failed = [];
  let order = [];

  // Promise wrapper
  function loadAsync(task) {
    return new Promise((resolve, reject) => {
      fakeLoad(task.url, (ok) => {
        if (ok) resolve();
        else reject();
      });
    });
  }
  // runs tasks respecting concurrency and updates state
  function process() {
    if (active === 0 && readyQueue.length === 0) {
      // detect unresolved (cycle)
      for (let [id, deg] of indegree) {
        if (deg > 0 && !successCount.includes(id) && !failed.includes(id)) {
          failed.push(id);
        }
      }

      return callback({
        success: successCount,
        failed: failed,
        order: order,
      });
    }
    //Start tasks while under maxConcurrency limit
    while (active < maxConcurrency && readyQueue.length > 0) {
      const task = readyQueue.shift();
      active++;
      runT(task, retryLimit);
    }
  }
  //Executes a task with retry logic
  function runT(task, retriesLeft) {
    console.log("Running:", task.id);

    loadAsync(task)
      .then(() => {
        console.log("Success:", task.id);

        active--;
        if (!successCount.includes(task.id)) successCount.push(task.id);
        order.push(task.id);

        // unlock dependents Only on success
        for (let dep of dependencies.get(task.id)) {
          indegree.set(dep, indegree.get(dep) - 1);

          if (indegree.get(dep) === 0) {
            readyQueue.push(graph.get(dep));
          }
        }

        q();
        process();
      })
      .catch(() => {
        console.log("Failed attempt:", task.id);

        if (retriesLeft > 0) {
          runT(task, retriesLeft - 1);
        } else {
          console.log("Final Failed:", task.id);

          active--;
          if (!failed.includes(task.id)) failed.push(task.id);
          order.push(task.id);

          // fail dependents recursively
          function failDependents(id) {
            for (let dep of dependencies.get(id)) {
              if (!failed.includes(dep)) {
                failed.push(dep);
                failDependents(dep);
              }
            }
          }

          failDependents(task.id);

          process();
        }
      });
  }

  process();
}


// Test runner 
function runTest(name, requests, maxConcurrency, retryLimit) {
  return new Promise((resolve) => {
    console.log(`\n========= ${name} =========`);

    loadscript(requests, maxConcurrency, retryLimit, (result) => {
      console.log("Result:");
      console.log(JSON.stringify(result, null, 2));
      resolve();
    });
  });
}


//  Tests
async function runAllTests() {
  await runTest(
    "Basic",
    [
      { id: "A", url: "/a.js", priority: 1, dependencies: [] },
      { id: "B", url: "/b.js", priority: 1, dependencies: ["A"] },
    ],
    2,
    1,
  );

  await runTest(
    "Dedup",
    [
      { id: "A", url: "/a.js", priority: 1, dependencies: [] },
      { id: "A", url: "/a.js", priority: 1, dependencies: [] },
    ],
    2,
    1,
  );

  await runTest(
    "Priority vs Dependency",
    [
      { id: "A", url: "/a.js", priority: 1, dependencies: [] },
      { id: "B", url: "/b.js", priority: 10, dependencies: ["A"] },
    ],
    2,
    1,
  );

  await runTest(
    "Circular",
    [
      { id: "A", url: "/a.js", priority: 1, dependencies: ["B"] },
      { id: "B", url: "/b.js", priority: 1, dependencies: ["A"] },
    ],
    2,
    1,
  );

  await runTest(
    "Retry",
    [{ id: "A", url: "/a.js", priority: 1, dependencies: [] }],
    1,
    2,
  );
}

runAllTests();
