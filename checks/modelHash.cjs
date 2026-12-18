const crypto=require('node:crypto')
const fs=require('node:fs')
module.exports=function modelHash(){
 const sha=crypto.createHash('sha256')
 for(const name of ['physics','track','vehicle','dynamics','season','math'])sha.update(fs.readFileSync('src/'+name+'.js','utf8').replace(/\r\n/g,'\n'))
 sha.update(fs.readFileSync('src/course2014.json','utf8').trim())
 return sha.digest('hex')
}
