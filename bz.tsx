import React, { useEffect, useRef } from "react";
import axios from "axios";
import { Table, Select, Input, Button, Space, Drawer, Form, Radio, InputNumber, Dropdown, MenuProps } from "antd";
import { SearchOutlined, FilterOutlined } from "@ant-design/icons";
import { useAntdTable, useSetState } from "ahooks";
import { notification, Modal } from "antd";

const { Option } = Select;
import "./view.scss";
// 定义列的类型
type Column = {
    key: string;
    name: string;
    type: string;
};
// interface DataRow {
//     [key: string]: any;
// }
interface Result {
    total: number;
    list: Column[];
}

interface QueryData {
    condition: string;
    value: string;
    value2: string;
}

interface FormField {
    key: string;
    type: string;
    extData: any[];
    group?: string;
    readOnly: boolean;
    required: boolean;
    requiredMsg: string;
    showable: boolean;
    width: string;
    label: string;
    isKey: boolean;
    value: string;
    activeUrl: string; //这是为了后面做点击触发事件或者是 点击跳转用的
    //是否可查询
    allowQuery: boolean;
    // 查询条件
    queryData: QueryData;

}

type ComponentProps = {
    requestDataSource: any;
    style?: React.CSSProperties;
    pId: string;
};

// 固定的单位列表
const queryOptions = [
    { value: "like", label: "包含" },
    { value: "eq", label: "等于" },
    { value: "between", label: "介于" },
];

const WtProTableComponent: React.FC<ComponentProps> = ({ style, requestDataSource ,pId }) => {
    const [state, setState] = useSetState<{
        columns: Column[];
        data: any[];
        selectedRowKeys: React.Key[];
        searchOptions: { key: string; label: string }[]; // 用于存储从 fetchColumns 获取的选项
        searchJsons: { key: string; value: string }[];
        filterJsons : { key: string; value: string }[];
        buttonPermissions: { add: boolean; edit: boolean; delete: boolean };
        formData: FormField[];
        activeMenuItems: FormField[];
        drawerWidth: 0;
        formDlgTitle: string;
        objid: string;
        nid: string;
    }>({
        formDlgTitle: "新增",
        columns: [],
        data: [],
        selectedRowKeys: [],
        searchOptions: [],
        searchJsons: [],
        filterJsons: [],
        buttonPermissions: { add: true, edit: true, delete: true },
        formData: [],
        activeMenuItems: [],
        drawerWidth: 0,
        objid: "",
        nid: "",
    });

    //搜索用的状态
    const [operationState, setOperationState] = useSetState({
        searchText: "123",
        selectedOption: "",
    });
    const [drawerVisible, setDrawerVisible] = useSetState({
        visible: false,
        title: "新增",
    });
    const [filterDrawerVisible, setFilterDrawerVisible] = useSetState({
        visible: false,
    });
    const drawerRef = useRef(null);
    const [xform] = Form.useForm();
    const [filterForm] = Form.useForm();
    // 获取列定义
    const fetchColumns = async () => {
        const response = await axios.get(requestDataSource + "/columns");
        console.log("没进来吗");
        const responseData = response.data.result;
        setState({
            columns: responseData.columns, // 设置列定义
            searchOptions: responseData.searchSelect || [], // 设置选择项
            buttonPermissions: responseData.buttonPermissions || { add: true, edit: true, delete: false }, // Update this line
            formData: responseData.formData || [],
            activeMenuItems: responseData.activeMenuItems, // Store formData
        }); // 设置列定义
    };
    // 动态生成表单字段
    const renderFormFields = () => {
        console.log("新修框");
        const initialValues: { [key: string]: any } = {};
        state.formData.map((field) => {
            if (field.value) {
                initialValues[field.key] = field.value;
            }
        });
        // 设置初始值
        xform.setFieldsValue(initialValues);
        return state.formData.map((field) => {
            const { showable, key, type, label, readOnly, extData, width, required ,requiredMsg } = field;
            const widthPercentage = (Number(width) / 10) * 100; // 计算宽度百分比
            const fieldProps = {
                name: key,
                label,
                rules: [{ required: required || false, message: requiredMsg }],
                style: { flex: `0 0 ${widthPercentage}%`, margin: "5px" }, // 设置flex属性
            };
            switch (type) {
                case "input":
                    if (!showable) {
                        return (
                            <Form.Item {...fieldProps} key={key} style={{ display: "none" }}>
                                <Input type="hidden" style={{ width: "100%" }} />
                            </Form.Item>
                        );
                    } else {
                        return (
                            <Form.Item {...fieldProps} key={key}>
                                <Input disabled={!readOnly} style={{ width: "100%" }} onChange={(e) => handleSetDefValue(key, e.target.value)} />
                            </Form.Item>
                        );
                    }
                case "number":
                    return (
                        <Form.Item {...fieldProps} key={key}>
                            <InputNumber disabled={!readOnly} style={{ width: "100%" }} />
                        </Form.Item>
                    );
                case "select":
                    return (
                        <Form.Item {...fieldProps} key={key}>
                            <Select disabled={!readOnly} style={{ width: "100%" }}>
                                {extData.map((option) => (
                                    <Select.Option key={option.key} value={option.key}>
                                        {option.value}
                                    </Select.Option>
                                ))}
                            </Select>
                        </Form.Item>
                    );
                case "radio":
                    return (
                        <Form.Item {...fieldProps} key={key}>
                            <Radio.Group disabled={!readOnly}>
                                {extData.map((option) => (
                                    <Radio key={option.key} value={option.key}>
                                        {option.value}
                                    </Radio>
                                ))}
                            </Radio.Group>
                        </Form.Item>
                    );
                default:
                    return null;
            }
        });
    };
    const renderFilterFormFields = () => {
        console.log("这是查询用的框");
        // const initialValues: { [key: string]: any } = {};
        // state.formData.map((field) => {
        //     if (field.value) {
        //         initialValues[field.key] = field.value;
        //     }
        // });
        // // 设置初始值
        filterForm.setFieldsValue(state.filterJsons);
        return state.formData
            .filter((field) => field.allowQuery)
            .map((field) => {
                const { key, label, queryData = { condition: "like" } } = field;
                return (
                    <Form.Item label={label} key={key}  style={{ width: '100%', marginBottom: 24 }}>
                        <Select defaultValue={"like"} onChange={(value) => handleSelectChange(value, key)} style={{ width: "18%" ,marginRight: 8 }}>
                            {queryOptions.map((option) => (
                                <Option key={option.value} value={option.value}>
                                    {option.label}
                                </Option>
                            ))}
                        </Select>
                        {queryData.condition === "between" ? (
                            startEndInputs( key)
                        ) : (
                            <Input placeholder="请输入" onChange={(e) => handleInputChange(e.target.value, key, "start")} style={{ width: "60%" }} />
                        )}
                    </Form.Item>
                );
            });
    };
    const startEndInputs = (key: string) => {
        return (
            <>
                <Input placeholder="" onChange={(e) => handleInputChange(e.target.value, key, "start")} style={{ marginRight : 8 ,width: "29%"}}/>
                <Input placeholder="" onChange={(e) => handleInputChange(e.target.value, key, "end")} style={{width: "29%"}}/>
            </>
        );
    };

    function updatedSearchJsons(searchJson: { key: string; value: string }) {
        if (!searchJson) {
            searchJson = { key: "", value: "" };
        }
        return [...state.searchJsons, searchJson].filter((json) => json.value !== null && json.value !== "");
    }
    // const buildFilterJson = (): any => {
    //     return  state.filterJsons;
    // };

    const handleSelectChange = (value: string, id: string) => {
        setState({
            formData: state.formData.map((field) => {
                if (field.key === id) {
                    return {
                        ...field,
                        queryData: {
                            ...field.queryData,
                            condition: value,
                        },
                    };
                }
                return field;
            }),
        });
    };

    const handleInputChange = (value: string, id: string, type: "start" | "end") => {
        //从status中获取formdata 来循环 设置值
        setState({
            formData: state.formData.map((field) => {
                if (field.key === id) {
                    return {
                        ...field,
                        queryData: {
                            ...field.queryData,
                            value: value,
                            //如果为end 就设置value2的值
                            value2: type === "end" ? value : "",
                        },
                    };
                }
                return field;
            }),
        });
    };

    // 获取数据
    const fetchData = async (params: { pageSize: number; current: number; searchJson?: { key: string; value: string } }): Promise<Result> => {
        const { pageSize, current, searchJson } = params;
        const response = await axios.post(requestDataSource + "/page", {
            objid: state.objid,
            id: state.nid,
            page: current,
            pageSize: pageSize,
            paramMap: {
                ...updatedSearchJsons(searchJson)
            },
        });
        return {
            list: response.data.result.items,
            total: response.data.result.total,
        };
    };

    // 使用 useEffect 在组件挂载时获取列定义
    useEffect(() => {
        console.log("Received pid:", pId);
        fetchColumns();
        if (drawerRef.current) {
            setState({ drawerWidth: drawerRef.current.clientWidth });
        }
    }, [pId]);
    // 操作栏的事件处理
    const handleFilter = () => {
        setDrawerVisible({ visible: false });
        setFilterDrawerVisible({ visible: true });
    };
    const handleSearch = async () => {
        const { searchText, selectedOption } = operationState;
        const searchJson = {
            key: selectedOption,
            value: searchText,
        };
        console.log("Searching for:", searchJson);
        if (searchJson.key) {
            tableProps.onChange(1); // Triggering the pagination change
           // await fetchData({ pageSize: tableProps.pagination.pageSize, current: 1, searchJson: searchJson });
            console.log("Searching for:", searchJson);
        }
    };

    const handleAdd = () => {
        console.log("Add new item");
        setDrawerVisible({ visible: true });
        setState({ formDlgTitle: "新增" });
        // 实现新增逻辑
    };

    const handleEdit = () => {
        if (state.selectedRowKeys.length === 1) {
            console.log("Edit selected item with key:", state.selectedRowKeys[0]);
            //实现编辑逻辑
            //首先获取要编辑的行的id
            const objid = state.selectedRowKeys[0];
            //做ajax请求
            axios.post(requestDataSource + `/getModel`, {
                objid: objid,
            }).then((response) => {
                //弹出新增修改框 将标题设置为修改
                const responseData = response.data.result;
                setDrawerVisible({ visible: true });
                setState({ formDlgTitle: "修改" });
                const initialValues: { [key: string]: any } = {};
                console.log("================>");
                console.log(responseData);
                state.formData.map((field) => {
                    console.log(field.key);
                    console.log(responseData[field.key]);
                    if (responseData[field.key]) {
                        initialValues[field.key] = responseData[field.key];
                    }
                });
                // 设置初始值
                xform.setFieldsValue(initialValues);
            });
        } else {
            notification.warning({
                message: "警告",
                description: "请选中一行进行编辑。",
                placement: "top",
            });
        }
    };

    const handleDelete = () => {
        const list = Object.values(state.selectedRowKeys);
        if (state.selectedRowKeys.length > 0) {
            Modal.confirm({
                title: "确认删除",
                content: "您确定要删除选中的数据吗？",
                onOk: async () => {
                    try {
                        await axios.post(requestDataSource + `/delete`, list);
                        notification.success({
                            message: "成功",
                            description: "数据已成功删除。",
                            placement: "top",
                        });
                        setState({ selectedRowKeys: [] });
                        handleSearch() ;
                    } catch (error) {
                        notification.error({
                            message: "错误",
                            description: "删除数据时出错，请稍后再试。",
                            placement: "top",
                        });
                    }
                },
            });
        } else {
            notification.warning({
                message: "警告",
                description: "请至少选中一行进行删除。",
                placement: "top",
            });
        }
    };
    // 使用 useAntdTable 获取表格属性
    const { tableProps } = useAntdTable(fetchData, {
        defaultPageSize: 10,
    });
    const rowSelection = {
        selectedRowKeys: state.selectedRowKeys,
        onChange: (newSelectedRowKeys: React.Key[]) => {
            setState({ selectedRowKeys: newSelectedRowKeys });
        },
    };

    const handleFilterSubmit = async (values: any) => {
        console.log("Submitted values:", values); // 打印表单值
        //处理高级搜索
        setFilterDrawerVisible({ visible: false })
        setState({filterJsons: values})
        handleSearch();
    };

    const handleAddSubmit = async (values: any) => {
        console.log("Submitted values:", values); // 打印表单值
        //做axios 请求
        const response =await axios.post(requestDataSource + "/save", {
            ...values,
        })
        if(response.data.code === 200){
            notification.success({
                message: "成功",
                description: "数据已保存。",
                placement: "top",
            });
        }else{
            notification.error({
                message: "错误",
                description: "保存数据时出错，请稍后再试。",
                placement: "top",
            });
        }
        // 在这里可以添加提交逻辑，例如发送请求
        setDrawerVisible({ visible: false }); // 提交后关闭抽屉
        xform.resetFields(); // 重置表单
        handleSearch();
    };
    const handleSetDefValue = (key: string, value: any) => {
        console.log(key, value);
        xform.setFieldsValue({ [key]: value });
    };

    const handleMenuClick: MenuProps["onClick"] = (e) => {
        console.log("click", e);
    };
    const createMenuItems = () => {
        return state.activeMenuItems.map((item) => ({
            key: item.key,
            label: item.label,
            onClick: () => handleMenuClick({ key: item.key } as any),
        }));
    };

    return (
        <div style={{ marginBottom: 16 }}>
            <div id={"dataView"}>
                <div style={{ display: "flex", justifyContent: "right" }}>
                    <Space style={{ marginBottom: 16 }}>
                        <Select
                            style={{ width: 120 }}
                            value={operationState.selectedOption}
                            onChange={(value) => setOperationState({ selectedOption: value })}
                            placeholder="选择搜索项"
                        >
                            {state.searchOptions.map((option) => (
                                <Select.Option key={option.key} value={option.key}>
                                    {option.label}
                                </Select.Option>
                            ))}
                        </Select>
                        <Input
                            placeholder="搜索"
                            value={operationState.searchText}
                            onChange={(e) => setOperationState({ searchText: e.target.value })}
                            style={{ width: 200 }}
                            //设置默认值
                        />
                        <Button type="primary" icon={<SearchOutlined />} onClick={handleSearch} style={{ borderRadius: "6px 0 0 6px" }}>
                            搜索
                        </Button>
                        <Button
                            type="primary"
                            icon={<FilterOutlined />}
                            onClick={handleFilter}
                            style={{ marginLeft: -7, borderRadius: "0 6px 6px 0" }}
                        />
                        <Button type="primary" onClick={handleAdd} disabled={!state.buttonPermissions.add}>
                            新增
                        </Button>
                        <Button onClick={handleEdit} disabled={!state.buttonPermissions.edit}>
                            编辑
                        </Button>
                        <Button danger onClick={handleDelete} disabled={!state.buttonPermissions.delete}>
                            删除
                        </Button>
                        {state.activeMenuItems?.length  > 0 && (
                            <Dropdown.Button type="primary" menu={{ items: createMenuItems() }}>
                                操作菜单
                            </Dropdown.Button>
                        )}
                    </Space>
                </div>
                <Table
                    rowSelection={{
                        type: "checkbox",
                        ...rowSelection,
                    }}
                    columns={state.columns}
                    rowKey="objid" // 假设 id 是唯一标识
                    style={{ overflow: "auto", ...style }}
                    {...tableProps} // 将 tableProps 解构传入 Table
                />
            </div>
            <div id={"dataDrawerView"}>
                <Drawer
                    title={state.formDlgTitle}
                    placement="right"
                    onClose={() => setDrawerVisible({ visible: false })}
                    open={drawerVisible.visible}
                    width="60%"
                    maskClosable={false}
                >
                    <div style={{ display: "flex", flexWrap: "wrap", padding: "10px" }}>
                        <Form
                            onFinish={handleAddSubmit}
                            onFinishFailed={(errorInfo) => {
                                console.log("Failed:", errorInfo);
                            }}
                            layout="vertical"
                            style={{ width: "100%", display: "flex", flexWrap: "wrap" }}
                            id={"dynamicForm"}
                            form={xform}
                        >
                            {drawerVisible.visible&&renderFormFields()}
                        </Form>
                    </div>
                    <div style={{ padding: "10px", borderTop: "1px solid #f0f0f0" }}>
                        <Button type="primary" htmlType="submit" form="dynamicForm" style={{ marginRight: 8 }}>
                            提交
                        </Button>
                        <Button onClick={() => setDrawerVisible({ visible: false })}>取消</Button>
                    </div>
                </Drawer>
            </div>
            <div id={"dataModalView"}>
                <Drawer
                    title="高级筛选"
                    placement="right"
                    onClose={() => setFilterDrawerVisible({ visible: false })}
                    open={filterDrawerVisible.visible}
                    width="60%"
                    maskClosable={false}
                >
                    <Form
                        onFinish={handleFilterSubmit}
                        onFinishFailed={(errorInfo) => {
                            console.log("Failed:", errorInfo);
                        }}
                        // layout="inline"
                        style={{ width: "100%",  flexDirection: "row" }}
                        id={"dynamicFilterForm"}
                        form={filterForm}
                    >
                        {filterDrawerVisible.visible && renderFilterFormFields()}
                    </Form>
                    <div style={{ padding: "10px", borderTop: "1px solid #f0f0f0" }}>
                        <Button type="primary" htmlType="submit" form="dynamicFilterForm" style={{ marginRight: 8 }}>
                            查询
                        </Button>
                        <Button onClick={() => setFilterDrawerVisible({ visible: false })}>取消</Button>
                    </div>
                </Drawer>
            </div>
        </div>
    );
};

export default WtProTableComponent;

为什么点击搜索的时候 先调用fetchdata 而不是 handleSearch
