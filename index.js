require("dotenv").config();
const fs = require("fs");
const {
  Client,
  GatewayIntentBits,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  SlashCommandBuilder,
  REST,
  Routes,
  Events
} = require("discord.js");

const client = new Client({
  intents: [GatewayIntentBits.Guilds]
});

const db = JSON.parse(fs.readFileSync("./db.json"));

function save() {
  fs.writeFileSync("./db.json", JSON.stringify(db, null, 2));
}

function getKey(nome, nascita) {
  return `${nome}|${nascita}`;
}

function getAgente(id) {
  if (!db.agenti[id]) {
    db.agenti[id] = {
      arresti: 0,
      multe: 0,
      denunce: 0,
      pda: 0,
      sequestri: 0,
      cartellini: 0,
      giorni: 0
    };
  }
  return db.agenti[id];
}

function getPersona(nome, nascita) {
  const key = getKey(nome, nascita);
  if (!db.persone[key]) {
    db.persone[key] = {
      nome,
      nascita,
      arresti: [],
      denunce: 0,
      multe: 0,
      sequestri: 0,
      pda: null
    };
  }
  return db.persone[key];
}

let arrestoID = 1;
let pdaID = 1;
let sequestroID = 1;

client.once("ready", async () => {
  console.log("BOT ONLINE");

  const commands = [
    new SlashCommandBuilder()
      .setName("arresto")
      .setDescription("Registra arresto")
      .addStringOption(o=>o.setName("nome").setDescription("Nome Cognome").setRequired(true))
      .addStringOption(o=>o.setName("nascita").setDescription("Data nascita").setRequired(true))
      .addStringOption(o=>o.setName("reati").setDescription("Reati").setRequired(true))
      .addIntegerOption(o=>o.setName("mesi").setDescription("Mesi").setRequired(true))
      .addStringOption(o=>o.setName("sequestrati").setDescription("Oggetti sequestrati").setRequired(true))
      .addStringOption(o=>o.setName("consegnati").setDescription("Oggetti consegnati").setRequired(true))
      .addAttachmentOption(o=>o.setName("foto").setDescription("Foto").setRequired(true)),

    new SlashCommandBuilder()
      .setName("multa")
      .setDescription("Registra multa")
      .addStringOption(o=>o.setName("nome").setDescription("Nome").setRequired(true))
      .addStringOption(o=>o.setName("nascita").setDescription("Nascita").setRequired(true))
      .addStringOption(o=>o.setName("motivo").setDescription("Motivo").setRequired(true))
      .addIntegerOption(o=>o.setName("importo").setDescription("Importo").setRequired(true)),

    new SlashCommandBuilder()
      .setName("info_persona")
      .setDescription("Info persona")
      .addStringOption(o=>o.setName("nome").setDescription("Nome").setRequired(true))
      .addStringOption(o=>o.setName("nascita").setDescription("Nascita").setRequired(true)),

    new SlashCommandBuilder()
      .setName("pannello_cartellino")
      .setDescription("Crea pannello cartellino")
  ];

  const rest = new REST({ version: "10" }).setToken(process.env.TOKEN);
  await rest.put(
    Routes.applicationGuildCommands(process.env.CLIENT_ID, process.env.GUILD_ID),
    { body: commands }
  );
});

client.on(Events.InteractionCreate, async interaction => {

  // ================= ARRESTO =================
  if (interaction.commandName === "arresto") {
    const nome = interaction.options.getString("nome");
    const nascita = interaction.options.getString("nascita");
    const reati = interaction.options.getString("reati");
    const mesi = interaction.options.getInteger("mesi");

    const persona = getPersona(nome, nascita);
    const agente = getAgente(interaction.user.id);

    const id = arrestoID++;

    db.arresti[id] = { nome, nascita, reati, mesi };
    persona.arresti.push(id);
    agente.arresti++;

    save();

    const embed = new EmbedBuilder()
      .setTitle("ARRESTO REGISTRATO")
      .addFields(
        { name: "ID", value: String(id) },
        { name: "Nome", value: nome },
        { name: "Reati", value: reati },
        { name: "Mesi", value: String(mesi) }
      );

    return interaction.reply({ embeds: [embed] });
  }

  // ================= MULTA =================
  if (interaction.commandName === "multa") {
    const nome = interaction.options.getString("nome");
    const nascita = interaction.options.getString("nascita");

    const persona = getPersona(nome, nascita);
    const agente = getAgente(interaction.user.id);

    persona.multe++;
    agente.multe++;

    save();

    return interaction.reply("Multa registrata");
  }

  // ================= INFO =================
  if (interaction.commandName === "info_persona") {
    const nome = interaction.options.getString("nome");
    const nascita = interaction.options.getString("nascita");

    const persona = getPersona(nome, nascita);

    const embed = new EmbedBuilder()
      .setTitle("INFO PERSONA")
      .setDescription(`Nome: ${nome}\nFedina: ${persona.arresti.length ? "Sporca" : "Pulita"}`)
      .addFields(
        { name: "Denunce", value: String(persona.denunce) },
        { name: "Multe", value: String(persona.multe) },
        { name: "Sequestri", value: String(persona.sequestri) }
      );

    return interaction.reply({ embeds: [embed] });
  }

  // ================= CARTELLINO PANEL =================
  if (interaction.commandName === "pannello_cartellino") {

    const embed = new EmbedBuilder()
      .setTitle("CARTELLINO FDO")
      .setDescription(
`Agente usa i bottoni:

▶️ Timbra Entrata
⏹️ Timbra Uscita
👥 In servizio
ℹ️ Info`
      );

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId("start").setLabel("Timbra Entrata").setStyle(ButtonStyle.Success),
      new ButtonBuilder().setCustomId("stop").setLabel("Timbra Uscita").setStyle(ButtonStyle.Danger),
      new ButtonBuilder().setCustomId("servizio").setLabel("In Servizio").setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId("info").setLabel("Info").setStyle(ButtonStyle.Secondary)
    );

    return interaction.reply({ embeds: [embed], components: [row] });
  }

  // ================= BOTTONI =================
  if (interaction.isButton()) {
    const id = interaction.user.id;
    const agente = getAgente(id);

    if (interaction.customId === "start") {
      db.cartellini[id] = Date.now();
      agente.cartellini++;
      save();
      return interaction.reply({ content: "Entrato in servizio", ephemeral: true });
    }

    if (interaction.customId === "stop") {
      if (!db.cartellini[id]) return;
      const tempo = Date.now() - db.cartellini[id];
      agente.giorni += 1;
      delete db.cartellini[id];
      save();
      return interaction.reply({ content: "Uscito dal servizio", ephemeral: true });
    }

    if (interaction.customId === "servizio") {
      const list = Object.keys(db.cartellini).map(x=>`<@${x}>`).join("\n") || "Nessuno";
      return interaction.reply({ content: list, ephemeral: true });
    }

    if (interaction.customId === "info") {
      return interaction.reply({
        content: `Cartellini: ${agente.cartellini}\nGiorni: ${agente.giorni}`,
        ephemeral: true
      });
    }
  }

});

client.login(process.env.TOKEN);