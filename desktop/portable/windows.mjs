import {readFileSync,writeFileSync} from 'node:fs'
import {NtExecutable,NtExecutableResource} from 'pe-library'
import {Resource,Data} from 'resedit'
const file=process.argv[2]
const exe=NtExecutable.from(readFileSync(file),{ignoreCert:true})
const resources=NtExecutableResource.from(exe)
const group=Resource.IconGroupEntry.fromEntries(resources.entries)[0]
const icon=new Data.RawIconItem(readFileSync('desktop/portable/icon.png'),256,256,32)
Resource.IconGroupEntry.replaceIconsForResource(resources.entries,group.id,group.lang,[icon])
const info=Resource.VersionInfo.fromEntries(resources.entries)[0]
info.setFileVersion(3,0,0,1,1033)
info.setProductVersion(3,0,0,1,1033)
info.setStringValues({lang:1033,codepage:1200},{
  CompanyName:'Anime2Real',FileDescription:'Atashi',ProductName:'Atashi',
  OriginalFilename:'Atashi.exe',InternalName:'Atashi',ProductVersion:'3.0.0-preview.1'
})
info.outputToResourceEntries(resources.entries)
resources.outputResource(exe)
writeFileSync(file,Buffer.from(exe.generate()))
