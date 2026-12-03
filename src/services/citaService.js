const Cita = require("../models/Cita");
const Paciente = require("../models/Paciente");
const Odontologo = require("../models/Odontologo");
const Servicio = require("../models/Servicio");

/**
 * Solicitar una cita
 */
const solicitarCita = async (datos) => {

    const {
        odontologo,
        servicio,
        fecha,
        hora,
        observaciones
    } = datos;

    const nombre = String(datos.nombre || "").trim();
    const apellido = String(datos.apellido || "").trim();
    const telefono = String(datos.telefono || "").trim();

    if (!nombre || !apellido || !telefono) {
        throw new Error("Nombre, apellido y teléfono son obligatorios.");
    }

    // Buscar paciente por teléfono + nombre + apellido (sin distinguir
    // mayúsculas). Solo el teléfono no basta: una familia puede compartirlo.
    const exacto = (valor) => new RegExp(
        `^${valor.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`,
        "i"
    );

    let paciente = await Paciente.findOne({
        telefono,
        nombre: exacto(nombre),
        apellido: exacto(apellido)
    });

    // Si no existe lo crea automáticamente
    if (!paciente) {

        paciente = new Paciente({
            nombre,
            apellido,
            telefono
        });

        await paciente.save();

    }

    // Verificar odontólogo

    const existeOdontologo = await Odontologo.findById(
        odontologo
    );

    if (!existeOdontologo) {

        throw new Error("El odontólogo seleccionado no existe.");

    }

    if (!existeOdontologo.activo) {

        throw new Error("El odontólogo no se encuentra disponible.");

    }

    // Verificar servicio

    const existeServicio = await Servicio.findById(
        servicio
    );

    if (!existeServicio) {

        throw new Error("El servicio seleccionado no existe.");

    }

    if (!existeServicio.activo) {

        throw new Error("El servicio no se encuentra disponible.");

    }

    // Verificar horario ocupado

    const citaExistente = await Cita.findOne({

        odontologo,

        fecha: new Date(fecha),

        hora

    });

    if (citaExistente) {

        throw new Error(
            "El odontólogo ya tiene una cita en ese horario."
        );

    }

    const nuevaCita = new Cita({

        paciente: paciente._id,

        odontologo,

        servicio,

        fecha,

        hora,

        observaciones

    });

    await nuevaCita.save();

    return await nuevaCita.populate([
        {
            path: "paciente"
        },
        {
            path: "odontologo",
            populate: {
                path: "especialidad"
            }
        },
        {
            path: "servicio"
        }
    ]);

};

/**
 * Obtener todas las citas
 */

const obtenerCitas = async () => {

    return await Cita.find()

        .populate("paciente")

        .populate({
            path: "odontologo",
            populate: {
                path: "especialidad"
            }
        })

        .populate("servicio")

        .sort({

            fecha: 1,

            hora: 1

        });

};

const obtenerResumenCitas = async () => {
    const estados = await Cita.aggregate([
        { $group: { _id: "$estado", cantidad: { $sum: 1 } } }
    ]);
    const resumen = {
        total: 0,
        Pendiente: 0,
        Confirmada: 0,
        Finalizada: 0,
        Cancelada: 0
    };

    estados.forEach(({ _id, cantidad }) => {
        resumen[_id] = cantidad;
        resumen.total += cantidad;
    });

    return resumen;
};

/**
 * Buscar citas de todo el historial por paciente, teléfono, correo o servicio.
 * Cada palabra debe coincidir con algún dato del paciente para admitir
 * búsquedas por nombre y apellido completos.
 */
const buscarCitas = async (termino, estado) => {
    const texto = String(termino || "").trim().slice(0, 100);
    const filtroEstado = ["Pendiente", "Confirmada", "Finalizada", "Cancelada"].includes(estado)
        ? estado
        : null;
    if (!texto && !filtroEstado) return [];

    const filtros = [];
    if (filtroEstado) filtros.push({ estado: filtroEstado });

    if (texto) {
        const escaparRegex = (valor) => valor.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const palabras = texto.split(/\s+/).filter(Boolean);
        const camposPaciente = ["nombre", "apellido", "telefono", "correo", "documento"];
        const condicionesPaciente = palabras.map((palabra) => {
            const regex = new RegExp(escaparRegex(palabra), "i");
            return { $or: camposPaciente.map((campo) => ({ [campo]: regex })) };
        });
        const regexServicio = new RegExp(palabras.map(escaparRegex).join("\\s+"), "i");

        const [pacientes, servicios] = await Promise.all([
            Paciente.find({ $and: condicionesPaciente }).select("_id"),
            Servicio.find({ nombre: regexServicio }).select("_id")
        ]);

        const alternativas = [];
        if (pacientes.length) alternativas.push({ paciente: { $in: pacientes.map((p) => p._id) } });
        if (servicios.length) alternativas.push({ servicio: { $in: servicios.map((s) => s._id) } });
        if (!alternativas.length) return [];
        filtros.push({ $or: alternativas });
    }

    const consulta = filtros.length === 1 ? filtros[0] : { $and: filtros };
    return await Cita.find(consulta)
        .populate("paciente")
        .populate({
            path: "odontologo",
            populate: { path: "especialidad" }
        })
        .populate("servicio")
        .sort({ fecha: 1, hora: 1 });
};

/**
 * Obtener una cita
 */

const obtenerCita = async (id) => {

    return await Cita.findById(id)

        .populate("paciente")

        .populate({
            path: "odontologo",
            populate: {
                path: "especialidad"
            }
        })

        .populate("servicio");

};

/**
 * Buscar por paciente
 */

const obtenerCitasPaciente = async (pacienteId) => {

    return await Cita.find({

        paciente: pacienteId

    })

        .populate("paciente")

        .populate({
            path: "odontologo",
            populate: {
                path: "especialidad"
            }
        })

        .populate("servicio")

        .sort({

            fecha: -1

        });

};

/**
 * Buscar por odontólogo
 */

const obtenerCitasOdontologo = async (odontologoId) => {

    return await Cita.find({

        odontologo: odontologoId

    })

        .populate("paciente")

        .populate({
            path: "odontologo",
            populate: {
                path: "especialidad"
            }
        })

        .populate("servicio")

        .sort({

            fecha: -1

        });

};

/**
 * Buscar por fecha
 */

const obtenerCitasFecha = async (fecha) => {

    return await Cita.find({

        fecha: new Date(fecha)

    })

        .populate("paciente")

        .populate({
            path: "odontologo",
            populate: {
                path: "especialidad"
            }
        })

        .populate("servicio");

};

/**
 * Obtener horas ocupadas para la disponibilidad
 */
const obtenerHorasOcupadas = async (odontologoId, fecha) => {
    // Buscamos las citas del odontólogo en esa fecha exacta
    const citas = await Cita.find({
        odontologo: odontologoId,
        fecha: new Date(fecha)
    });

    // Extraemos únicamente el campo de la hora de cada cita (ej: ["09:00", "11:30"])
    const horasOcupadas = citas.map(cita => cita.hora);
    return horasOcupadas;
};

/**
 * Cambiar estado
 */

const cambiarEstado = async (id, estado) => {

    return await Cita.findByIdAndUpdate(

        id,

        {
            estado
        },

        {
            new: true,
            runValidators: true
        }

    )

        .populate("paciente")

        .populate({
            path: "odontologo",
            populate: {
                path: "especialidad"
            }
        })

        .populate("servicio");

};

/**
 * Eliminar cita
 */

const eliminarCita = async (id) => {

    return await Cita.findByIdAndDelete(id);

};

module.exports = {

    solicitarCita,

    obtenerCitas,
    obtenerResumenCitas,
    buscarCitas,

    obtenerCita,

    obtenerCitasPaciente,

    obtenerCitasOdontologo,

    obtenerCitasFecha,

    obtenerHorasOcupadas, // <--- Agregada aquí para exportarla

    cambiarEstado,

    eliminarCita

};
