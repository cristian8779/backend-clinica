const mongoose = require("mongoose");

const pacienteSchema = new mongoose.Schema(
    {
        nombre: {
            type: String,
            required: true,
            trim: true
        },

        apellido: {
            type: String,
            required: true,
            trim: true
        },

        // Opcional: el agendamiento público solo pide nombre, apellido y
        // teléfono. La unicidad se aplica únicamente a los pacientes que
        // sí tienen documento (ver índice parcial abajo).
        documento: {
            type: String,
            trim: true
        },

        telefono: {
            type: String,
            required: true,
            trim: true
        },

        correo: {
            type: String,
            lowercase: true,
            trim: true
        },

        fechaNacimiento: {
            type: Date
        },

        direccion: {
            type: String
        },

        activo: {
            type: Boolean,
            default: true
        }
    },
    {
        timestamps: true,
        versionKey: false
    }
);

// Documento único solo cuando existe. Un índice `unique` normal trataría a
// todos los pacientes sin documento como el mismo valor (null) y el segundo
// fallaría con E11000.
pacienteSchema.index(
    { documento: 1 },
    {
        name: "documento_unico_si_existe",
        unique: true,
        partialFilterExpression: { documento: { $type: "string" } }
    }
);

module.exports = mongoose.model("Paciente", pacienteSchema);