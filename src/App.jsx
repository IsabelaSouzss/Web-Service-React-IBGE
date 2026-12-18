import { useEffect, useState } from 'react'

const API_IBGE = 'https://servicodados.ibge.gov.br/api'

async function buscarDados(caminho) {
  const resposta = await fetch(API_IBGE + caminho)

  if (!resposta.ok) {
    throw new Error('O servidor respondeu com o status ' + resposta.status + '.')
  }

  return resposta.json()
}

function formatarNumero(numero) {
  return numero.toLocaleString('pt-BR')
}

function normalizar(texto) {
  return texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}

function App() {
  const [estados, setEstados] = useState([])
  const [carregandoEstados, setCarregandoEstados] = useState(true)
  const [uf, setUf] = useState('')
  const [municipios, setMunicipios] = useState([])
  const [filtro, setFiltro] = useState('')
  const [idSelecionado, setIdSelecionado] = useState(null)
  const [detalhe, setDetalhe] = useState(null)
  const [mensagem, setMensagem] = useState({ texto: '', tipo: '' })

  function mostrarMensagem(texto, tipo) {
    setMensagem({ texto, tipo })
  }

  useEffect(() => {
    let ignorar = false
    mostrarMensagem('Buscando estados no IBGE...', 'carregando')

    buscarDados('/v1/localidades/estados?orderBy=nome')
      .then((dados) => {
        if (ignorar) return
        setEstados(dados)
        mostrarMensagem(dados.length + ' estados carregados.', 'sucesso')
      })
      .catch((erro) => {
        if (ignorar) return
        mostrarMensagem('Não foi possível carregar os estados. ' + erro.message, 'erro')
        console.error(erro)
      })
      .finally(() => {
        if (!ignorar) setCarregandoEstados(false)
      })

    return () => {
      ignorar = true
    }
  }, [])

  useEffect(() => {
    let ignorar = false

    setFiltro('')
    setIdSelecionado(null)
    setDetalhe(null)
    setMunicipios([])

    if (uf === '') {
      if (estados.length > 0) mostrarMensagem('', '')
      return
    }

    mostrarMensagem('Buscando municípios de ' + uf + '...', 'carregando')

    async function carregar() {
      try {
        const lista = await buscarDados('/v1/localidades/estados/' + uf + '/municipios?orderBy=nome')
        if (ignorar) return

        setMunicipios(lista)
        mostrarMensagem(
          formatarNumero(lista.length) + ' municípios encontrados em ' + uf + '.',
          'sucesso'
        )
      } catch (erro) {
        if (ignorar) return
        mostrarMensagem('Não foi possível carregar os municípios. ' + erro.message, 'erro')
        console.error(erro)
      }
    }

    carregar()

    return () => {
      ignorar = true
    }
  }, [uf])

  useEffect(() => {
    if (idSelecionado === null) return
    let ignorar = false

    setDetalhe(null)
    mostrarMensagem('Buscando dados do município...', 'carregando')

    buscarDados('/v1/localidades/municipios/' + idSelecionado)
      .then((municipio) => {
        if (ignorar) return
        setDetalhe(municipio)
        mostrarMensagem('', '')
        console.log('Município:', municipio)
      })
      .catch((erro) => {
        if (ignorar) return
        mostrarMensagem('Não foi possível carregar o município. ' + erro.message, 'erro')
        console.error(erro)
      })

    return () => {
      ignorar = true
    }
  }, [idSelecionado])

  const textoFiltro = normalizar(filtro.trim())
  const encontrados = municipios.filter((m) => normalizar(m.nome).includes(textoFiltro))

  let total = ''
  if (municipios.length > 0) {
    total =
      textoFiltro === ''
        ? '(' + formatarNumero(municipios.length) + ')'
        : '(' + encontrados.length + ' de ' + formatarNumero(municipios.length) + ')'
  }

  function montarDadosDetalhe(municipio) {
    const imediata = municipio['regiao-imediata']
    const intermediaria = imediata ? imediata['regiao-intermediaria'] : null
    const estado = intermediaria ? intermediaria.UF : null
    const micro = municipio.microrregiao

    return [
      ['Código IBGE', municipio.id],
      ['Estado', estado ? estado.nome + ' (' + estado.sigla + ')' : '-'],
      ['Região', estado ? estado.regiao.nome : '-'],
      ['Região intermediária', intermediaria ? intermediaria.nome : '-'],
      ['Região imediata', imediata ? imediata.nome : '-'],
      ['Mesorregião', micro ? micro.mesorregiao.nome : 'Não definida'],
      ['Microrregião', micro ? micro.nome : 'Não definida'],
    ]
  }

  let opcaoInicial = 'Selecione um estado'
  if (carregandoEstados) {
    opcaoInicial = 'Carregando estados...'
  } else if (estados.length === 0) {
    opcaoInicial = 'Falha ao carregar'
  }

  return (
    <div className="caixa">
      <h1>Consulta IBGE</h1>

      <form onSubmit={(e) => e.preventDefault()}>
        <label htmlFor="estado">Escolha um estado:</label>
        <br />
        <select
          id="estado"
          value={uf}
          onChange={(e) => setUf(e.target.value)}
          disabled={estados.length === 0}
        >
          <option value="">{opcaoInicial}</option>
          {estados.map((estado) => (
            <option key={estado.id} value={estado.sigla}>
              {estado.nome} ({estado.sigla})
            </option>
          ))}
        </select>{' '}
        <input
          type="search"
          placeholder="Filtrar município"
          aria-label="Filtrar município"
          value={filtro}
          onChange={(e) => setFiltro(e.target.value)}
          disabled={municipios.length === 0}
        />
      </form>

      <p role="status" className={'mensagem ' + mensagem.tipo}>
        {mensagem.texto}
      </p>

      {detalhe && (
        <div className="detalhe">
          <h2>{detalhe.nome}</h2>
          <dl>
            {montarDadosDetalhe(detalhe).map(([titulo, valor]) => (
              <div key={titulo}>
                <dt>{titulo}</dt>
                <dd>{valor}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}

      <h2>Municípios {total}</h2>
      <ul className="lista">
        {municipios.length === 0 && (
          <li className="vazio">Selecione um estado para ver os municípios.</li>
        )}
        {municipios.length > 0 && encontrados.length === 0 && (
          <li className="vazio">Nenhum município encontrado.</li>
        )}
        {encontrados.map((municipio) => (
          <li key={municipio.id}>
            <button
              type="button"
              onClick={() => setIdSelecionado(municipio.id)}
              className={municipio.id === idSelecionado ? 'selecionado' : ''}
            >
              {municipio.nome}
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

export default App
