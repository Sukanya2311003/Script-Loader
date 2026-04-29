# Script Loader

This project implements a script loader that executes tasks while handling:

- Dependency resolution  
- Priority-based scheduling  
- Concurrency control  
- Retry mechanism  
- Failure propagation  

---

## 🚀 Approach

The solution models the problem as a **dependency graph**:

- Each task is treated as a node
- Dependencies are tracked using **indegree**
- Tasks with no dependencies are executed first
- A **priority queue** ensures higher priority tasks run earlier
- Execution is controlled using a **maxConcurrency limit**
- Failed tasks are retried up to a limit
- If a task fails permanently, all dependent tasks are also marked as failed

---

## ⚙️ How it works

1. Build graph using task dependencies  
2. Maintain a queue of ready tasks (indegree = 0)  
3. Execute tasks while respecting concurrency  
4. On success → unlock dependent tasks  
5. On failure → retry or propagate failure  
6. Return final result (success, failed, order)

---

## ▶️ How to run

```bash
node loadScript.js