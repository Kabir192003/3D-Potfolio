// Every tree on the map, for the distant view. Close trees are full models.
// Beyond the streaming radius the same tree continues as a lit picture of itself.
export const forest=[],models=[]
export const VALLEY=1
export function plantFar(kind,x,y,z,size,shade=1,flag=0){forest.push(kind,x,y,z,size,shade,flag)}
