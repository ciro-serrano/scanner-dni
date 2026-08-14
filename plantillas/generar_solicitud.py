import re
import sys
import json
import shutil
import os
import zipfile
import tempfile

def generar_solicitud(datos, ruta_plantilla, ruta_salida):
    tmpdir = tempfile.mkdtemp()
    
    with zipfile.ZipFile(ruta_plantilla, 'r') as z:
        z.extractall(tmpdir)
    
    doc_path = os.path.join(tmpdir, 'word', 'document.xml')
    with open(doc_path, 'r', encoding='utf-8') as f:
        content = f.read()
    
    matches = list(re.finditer(r'(<w:t[^>]*>)([^<]+)(</w:t>)', content))
    
    mapa = {
    28: datos.get('apellido', ''),
    30: datos.get('nombre', ''),
    32: datos.get('dni_numero', ''),
    34: datos.get('cuil', ''),
    36: datos.get('edad', ''),
    42: datos.get('fecha_nacimiento', ''),
    44: datos.get('domicilio', ''),
    68: datos.get('nombre_padre', ''),
    72: f" {datos.get('dni_padre', '')} | " if datos.get('dni_padre') else None,
    74: datos.get('cuil_padre', ''),
    76: f" {datos.get('tel_padre', '')} | " if datos.get('tel_padre') else None,
    86: datos.get('nombre_madre', ''),
    90: f" {datos.get('dni_madre', '')} | " if datos.get('dni_madre') else None,
    92: datos.get('cuil_madre', ''),
    94: f" {datos.get('tel_madre', '')} | " if datos.get('tel_madre') else None,
}
    indices_ordenados = sorted(mapa.keys(), reverse=True)
    
    for idx in indices_ordenados:
        valor = mapa[idx]
        if valor is None or valor == '':
            continue
        
        m = matches[idx]
        inicio = m.start(2)
        fin = m.end(2)
        
        texto_original = m.group(2)
        if texto_original.startswith(' '):
            nuevo_texto = f' {valor}'
        else:
            nuevo_texto = valor
        
        content = content[:inicio] + nuevo_texto + content[fin:]
        matches = list(re.finditer(r'(<w:t[^>]*>)([^<]+)(</w:t>)', content))
    
    with open(doc_path, 'w', encoding='utf-8') as f:
        f.write(content)
    
    with zipfile.ZipFile(ruta_salida, 'w', zipfile.ZIP_DEFLATED) as zout:
        for root, dirs, files in os.walk(tmpdir):
            for file in files:
                file_path = os.path.join(root, file)
                arcname = os.path.relpath(file_path, tmpdir)
                zout.write(file_path, arcname)
    
    shutil.rmtree(tmpdir)

if __name__ == '__main__':
    if len(sys.argv) != 4:
        print("Uso: python generar_solicitud.py <ruta_json> <ruta_plantilla> <ruta_salida>")
        sys.exit(1)
    
    ruta_json = sys.argv[1]
    ruta_plantilla = sys.argv[2]
    ruta_salida = sys.argv[3]
    
    with open(ruta_json, 'r', encoding='utf-8') as f:
        datos = json.load(f)
    
    generar_solicitud(datos, ruta_plantilla, ruta_salida)
    print(f"OK:{ruta_salida}")