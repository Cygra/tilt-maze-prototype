// Each strip is [odd cell count, top half-width, bottom half-width, height, bow].
// The two widths can differ, so the outline can taper, flare or step back in.
export const winter = [
  {kind:'tree', name:'圣诞树', seed:9365, radius:.225, wr:.083, rim:34, detours:[[1,5],[34,35]],
    rows:[
      [1,.6,1.45],[3,1.45,2.3],[5,2.3,3.15],
      [3,1.5,2.4],[5,2.4,3.3],[7,3.3,4.2],
      [5,2.5,3.25],[7,3.25,4],[7,4,4.75],[9,4.75,5.5],
      [3,1.5,1.5,1.45]
    ]},
  {kind:'snowman', name:'雪人', seed:19534, radius:.232, wr:.085, rim:31, detours:[[11,16],[33,39],[66,67]],
    rows:[
      [3,2.1,1.96],[3,1.96,1.82],[5,3.24,3.24,.8],
      // The open east-west corridor doubles as a clear field for the face.
      [5,2.41,2.99],[5,2.99,2.99,2.45,.28],[5,2.99,2.48],
      [5,2.48,2.48],
      [5,2.48,3.72],[7,3.72,4.31],[7,4.31,4.37],[7,4.37,3.75],
      [7,3.75,3.15],[5,3.15,2.05]
    ]},
  {kind:'crackers', name:'鞭炮', seed:18239, radius:.237, wr:.082, rim:26, detours:[[2,3],[31,38],[67,78]],
    rows:[
      [1,.48,1.55,.8],[3,1.55,2.62,1.4],[3,2.62,1.5,.8],
      [11,5.5,5.5,1.2],[11,5.5,5.5,1.2],[3,1.5,1.5,1.95],
      [11,5.5,5.5,1.2],[11,5.5,5.5,1.2],[3,1.5,1.5,1.95],
      [11,5.5,5.5,1.2],[11,5.5,5.5,1.2],[3,1.5,1.5,1.15],[3,1.5,1.5,1.15]
    ]}
]

export function winterLayout({kind,rows}) {
  const centers=[], edges=[], right=[]
  const half=rows.reduce((h,row)=>h+(row[3] || 1),0)/2
  // Bend both sides of each pair of firecrackers down from the central cord.
  const point=(x,y)=>[x,y-half+(kind==='crackers' && y>=3 ? Math.max(0,Math.abs(x)-1.5)*.55 : 0)]
  let y=0, prev
  function corner(x) {
    const p=point(x,y), last=right[right.length-1]
    if(!last || last[0]!==x || last[1]!==p[1]) right.push(p)
  }
  for (const [count,top,bottom,h=1,bow] of rows) {
    const r=(count-1)/2, mid=centers.length+r
    corner(top)
    for(let x=-r;x<=r;x++){
      const i=mid+x
      centers.push(point(x,y+h/2))
      if(x<r) edges.push({i,j:i+1,a:point(x+.5,y),b:point(x+.5,y+h)})
    }
    if(prev) {
      // Extend the row dividers to the actual contour. Close the unpaired
      // ends on sloping edges so the ball cannot get around a closed wall.
      const width=Math.min(top,prev.bottom), limit=Math.min(Math.max(r,prev.r),Math.ceil(width-.5))
      for(let x=-limit;x<=limit;x++){
        const a=point(x===-limit?-width:x-.5,y), b=point(x===limit?width:x+.5,y)
        if(Math.abs(x)<=Math.min(r,prev.r)) edges.push({i:prev.mid+x,j:mid+x,a,b})
        else edges.push({fixed:true,a,b})
      }
    }
    // Sample the cheek curve on the actual collision boundary as well.
    if(bow)for(const t of [.25,.5,.75]){
      right.push(point(top+(bottom-top)*t+4*bow*t*(1-t),y+h*t))
    }
    y+=h
    corner(bottom)
    prev={mid,r,bottom}
  }
  const border=right.concat(right.slice().reverse().map(([x,y])=>[-x,y]))
  // Keep the 3D frame small by removing points on straight runs.
  return {centers,edges,border:border.filter(([x,y],i)=>{
    const [a,b]=border[(i+border.length-1)%border.length], [c,d]=border[(i+1)%border.length]
    return Math.abs((x-a)*(d-y)-(y-b)*(c-x))>1e-6
  })}
}
