import {Component, type ReactNode} from 'react';
import {createRoot} from 'react-dom/client';
import AuthGate from './components/AuthGate';
import './index.css';

class AppRecovery extends Component<{children:ReactNode}, {failed:boolean}> {
  state = {failed:false};
  static getDerivedStateFromError() { return {failed:true}; }
  render() {
    if (this.state.failed) return <main className="tiger-auth tiger-auth-loading"><section role="alert"><p>Tiger Spin could not open this screen.</p><button onClick={()=>location.reload()}>Return to start</button></section></main>;
    return this.props.children;
  }
}

createRoot(document.getElementById('root')!).render(<AppRecovery><AuthGate /></AppRecovery>);
