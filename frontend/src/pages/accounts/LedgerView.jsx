import React from 'react';
import CashBookMasterFilter from './CashBookMasterFilter';
import './LedgerView.css';

const LedgerView = ({ ledgerName }) => {
  return <CashBookMasterFilter initialLedger={ledgerName || 'All'} key={ledgerName} />;
};

export default LedgerView;
