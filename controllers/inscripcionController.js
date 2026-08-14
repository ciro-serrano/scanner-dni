const Inscripcion = require("../models/Inscripcion");
const Historial = require("../models/Historial");

const inscripcionController = {
  crear: async (req, res) => {
    try {
      const {
        escaneo_id,
        nombre,
        apellido,
        dni_numero,
        fecha_nacimiento,
        sexo,
        domicilio,
        cuil,
        nombre_padre,
        dni_padre,
        cuil_padre,
        tel_padre,
        nombre_madre,
        dni_madre,
        cuil_madre,
        tel_madre,
      } = req.body;

      // Verificar campos obligatorios
      if (!escaneo_id || !nombre || !apellido || !dni_numero) {
        return res.status(400).json({
          error: "Faltan campos obligatorios",
        });
      }

      // Verificar que no exista ya una inscripción para ese escaneo
      const inscripcionExistente =
        await Inscripcion.buscarPorEscaneo(escaneo_id);
      if (inscripcionExistente) {
        return res.status(400).json({
          error: "Ya existe una inscripción para este escaneo",
        });
      }

      // Crear la inscripción
      const inscripcion_id = await Inscripcion.crear({
        escaneo_id,
        nombre,
        apellido,
        dni_numero,
        fecha_nacimiento,
        sexo,
        domicilio,
        cuil,
        nombre_padre,
        dni_padre,
        cuil_padre,
        tel_padre,
        nombre_madre,
        dni_madre,
        cuil_madre,
        tel_madre,
      });

      // Registrar en el historial
      await Historial.registrar(
        escaneo_id,
        "inscripcion_creada",
        `Inscripción creada con id: ${inscripcion_id}`,
      );

      return res.status(201).json({
        mensaje: "Inscripción creada correctamente",
        inscripcion_id,
      });
    } catch (error) {
      return res.status(500).json({
        error: "Error al crear la inscripción",
        detalle: error.message,
      });
    }
  },

  obtener: async (req, res) => {
    try {
      const inscripcion = await Inscripcion.buscarPorId(req.params.id);
      if (!inscripcion) {
        return res.status(404).json({
          error: "Inscripción no encontrada",
        });
      }
      return res.status(200).json({ inscripcion });
    } catch (error) {
      return res.status(500).json({
        error: "Error al obtener la inscripción",
        detalle: error.message,
      });
    }
  },

  listar: async (req, res) => {
    try {
      const inscripciones = await Inscripcion.listarTodas();
      return res.status(200).json({ inscripciones });
    } catch (error) {
      return res.status(500).json({
        error: "Error al listar inscripciones",
        detalle: error.message,
      });
    }
  },

  actualizarEstado: async (req, res) => {
    try {
      const { estado } = req.body;
      const estadosValidos = ["pendiente", "confirmada", "cancelada"];

      if (!estadosValidos.includes(estado)) {
        return res.status(400).json({
          error: "Estado inválido. Debe ser pendiente, confirmada o cancelada",
        });
      }

      await Inscripcion.actualizarEstado(req.params.id, estado);

      await Historial.registrar(
        req.params.id,
        "estado_actualizado",
        `Estado cambiado a: ${estado}`,
      );

      return res.status(200).json({
        mensaje: `Estado actualizado a: ${estado}`,
      });
    } catch (error) {
      return res.status(500).json({
        error: "Error al actualizar el estado",
        detalle: error.message,
      });
    }
  },

  descargarSolicitud: async (req, res) => {
    try {
      const inscripcion = await Inscripcion.buscarPorId(req.params.id);
      if (!inscripcion) {
        return res.status(404).json({
          error: "Inscripción no encontrada",
        });
      }

      const path = require("path");
      const { exec } = require("child_process");
      const os = require("os");
      const fs = require("fs");

      const datos = {
        apellido: inscripcion.apellido || "",
        nombre: inscripcion.nombre || "",
        dni_numero: inscripcion.dni_numero || "",
        cuil: inscripcion.cuil || "",
        edad: inscripcion.fecha_nacimiento
          ? String(
              new Date().getFullYear() -
                new Date(inscripcion.fecha_nacimiento).getFullYear(),
            )
          : "",
        fecha_nacimiento: inscripcion.fecha_nacimiento
          ? new Date(inscripcion.fecha_nacimiento).toLocaleDateString("es-AR")
          : "",
        domicilio: inscripcion.domicilio || "",
        nombre_padre: inscripcion.nombre_padre || "",
        dni_padre: inscripcion.dni_padre || "",
        cuil_padre: inscripcion.cuil_padre || "",
        nombre_madre: inscripcion.nombre_madre || "",
        dni_madre: inscripcion.dni_madre || "",
        cuil_madre: inscripcion.cuil_madre || "",
      };

      const plantilla = path.join(
        __dirname,
        "..",
        "plantillas",
        "solicitud.docx",
      );
      const salida = path.join(
        os.tmpdir(),
        `solicitud_${inscripcion.id}_${Date.now()}.docx`,
      );
      const script = path.join(
        __dirname,
        "..",
        "plantillas",
        "generar_solicitud.py",
      );

      // Guardar los datos en un archivo JSON temporal
      const archivoJson = path.join(
        os.tmpdir(),
        `datos_${inscripcion.id}_${Date.now()}.json`,
      );
      fs.writeFileSync(archivoJson, JSON.stringify(datos), "utf-8");

      const comando = `python "${script}" "${archivoJson}" "${plantilla}" "${salida}"`;

      exec(comando, (error, stdout, stderr) => {
        // Borrar el archivo JSON temporal siempre
        if (fs.existsSync(archivoJson)) fs.unlinkSync(archivoJson);

        if (error) {
          console.log("Error al generar el documento:", error);
          console.log("stderr:", stderr);
          return res.status(500).json({
            error: "Error al generar el documento",
            detalle: stderr,
          });
        }

        res.download(
          salida,
          `Solicitud_Inscripcion_${inscripcion.apellido}.docx`,
          (err) => {
            if (err) console.log("Error al enviar el archivo:", err);
            if (fs.existsSync(salida)) fs.unlinkSync(salida);
          },
        );
      });
    } catch (error) {
      return res.status(500).json({
        error: "Error al descargar la solicitud",
        detalle: error.message,
      });
    }
  },
};

module.exports = inscripcionController;
