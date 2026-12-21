// Each page references a JPEG XObject. Keep binary data in Blobs throughout.
export function documentPDF(count) {
  const parts = [], offsets = []
  let size = 0
  function write(value) {
    parts.push(value)
    size += typeof value === 'string' ? value.length : value.size // ASCII syntax
  }
  function object(id, dict, stream) {
    offsets[id] = size
    write(id+' 0 obj\n<< '+dict+(stream?' /Length '+stream.size:'')+' >>\n')
    if(stream) {
      write('stream\n')
      write(stream)
      write('\nendstream\n')
    }
    write('endobj\n')
  }
  write('%PDF-1.4\n')
  object(1,'/Type /Catalog /Pages 2 0 R')
  const ids = Array.from({length:count},(_,i)=>3+3*i)
  object(2,'/Type /Pages /Count '+count+' /Kids ['+ids.map(id=>id+' 0 R').join(' ')+']')
  return {
    add(index,{blob,width,height},pw=595.28,ph=841.89) {
      const id = ids[index]
      const scale = Math.min(pw/width,ph/height)
      const w = width*scale, h = height*scale
      const matrix = [w,0,0,h,(pw-w)/2,(ph-h)/2].map(n=>n.toFixed(5)).join(' ')
      object(id,'/Type /Page /Parent 2 0 R /MediaBox [0 0 '+pw+' '+ph+'] /Resources << /XObject << /Im '+(id+1)+' 0 R >> >> /Contents '+(id+2)+' 0 R')
      object(id+1,'/Type /XObject /Subtype /Image /Width '+width+' /Height '+height+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode',blob)
      object(id+2,'',new Blob(['q '+matrix+' cm /Im Do Q']))
    },
    finish(name) {
      const start = size
      write('xref\n0 '+offsets.length+'\n0000000000 65535 f \n')
      offsets.forEach(n=>write(String(n).padStart(10,'0')+' 00000 n \n'))
      write('trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+start+'\n%%EOF\n')
      return new File(parts,name,{type:'application/pdf'})
    }
  }
}
