/* eslint-disable react/jsx-props-no-spreading, react/prop-types */

import Container from "@material-ui/core/Container";
import Header from "../components/Header";

const App = ({ Component, pageProps }) => (
  <div>
    <Header />
    <Container>
      <Component {...pageProps} />
    </Container>
  </div>
)

export default App;