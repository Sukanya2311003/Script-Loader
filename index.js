function loadscript(requests, maxConcurrency, retryLimit, callback){
    const graph= new Map();
    const indegree= new Map();
    const dependencies= new Map();
    // deduplicating
    for(let req of requests){
        if(!graph.has(req.id)){
            graph.set(req.id, req);
            indegree.set(req.id, 0);
            dependencies.set(req.id, []);
        }
    }
    //
    for(let request of requests){
        for(let dep of request.deps || []){
            if(graph.has(dep)) continue;
            indegree.set(request.id, indegree.get(request.id)+1);
            dependencies.get(dep).push(request.id);
        }
    }
    // ready queue
    let readyQueue= [];
    for(let[id, deg] of indegree){
        if(deg===0) readyQueue.push(id);

    }
    const q= ()=>
        readyQueue.sort((a,b)=>b.priority-a.priority);
    q();
    let active=0;
    let successCount=[];
    let failed= [];
    let order=[];
    function process(){
        // if all tasks done
        if(active===0 && readyQueue.length===0){
            return callback(successCount, failed, order);
        }
        while(active<maxConcurrency && readyQueue.length>0){
            const task= readyQueue.shift();
            active++;
            runT(task, retryLimit);
            
}
    }
    function runT(task, retriesLeft){
        task.load().then(()=>{
            active--;
            successCount.push(task.id);
            order.push(task.id);

            //updating dep
            for(let dep of dependencies.get(task.id)){
                indegree.set(dep, indegree.get(dep)-1);
                if(indegree.get(dep)===0){
                    readyQueue.push(graph.get(dep));

                }
            }
            q();
            process();
        }).catch(()=>{
            if(retriesLeft>0){
                runT(task, retriesLeft-1);
            }
            else{
                active--;
                failed.push(task.id);
                order.push(task.id);
                process();
            }

        });
    }
    process();
}